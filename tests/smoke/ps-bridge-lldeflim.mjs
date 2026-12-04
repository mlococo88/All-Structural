#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), LLDL (2026-12-04): the live-load deflection limit. Headless Chromium, file://. The default project as
// RIDOT with a pedestrian load on 2.5 ft sidewalks: 1. the Loads tab shows the input "Live-load deflection limit, L / …" blank; 2. the Camber &
// deflection tab: the card "(RIDOT 2.4.2.6)", "Limit L/1000", the note with the rule and the link to the input; 3. the Owner card's RIDOT note;
// 4. L/1200 entered: "Limit L/1200", "(limit entered)"; 5. 0 console errors.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1280, vh: 1000, dsf: 1 });
const seed = den => p.evaluate(den => { localStorage.clear(); const P = PSBModel.newProject(); P.base.owner = 'RIDOT'; P.xs.dl = Object.assign(P.xs.dl || {}, { mode: 'distributed' });
  P.xs.dl.swL = Object.assign({}, P.xs.dl.swL, { w: 2.5, t: 8 }); P.xs.dl.swR = Object.assign({}, P.xs.dl.swR, { w: 2.5, t: 8 }); P.xs.dl.ped = 75;
  if (den != null) P.base.opt.llDefDen = den; localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); }, den);
const card = () => p.evaluate(() => document.getElementById('card-cbll').innerText);
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await seed(null); await p.reload(); await p.waitForSelector('#tabBar [data-otab]', { timeout: 90000 });
  await p.click('#inTabs [data-itab="loads"]'); await p.waitForTimeout(600);
  assert.equal(await p.evaluate(() => { const e = document.querySelector('[data-path="base.opt.llDefDen"]'); return e && e.value; }), ''); ok('Loads tab: the input, blank');
  await p.click('#inTabs [data-itab="own"]'); await p.waitForTimeout(600);
  assert.ok(await p.evaluate(() => !!document.getElementById('ownLLDefNote'))); ok('Owner card: the RIDOT 2.4.2.6 note');
  await p.evaluate(() => document.querySelector('#tabBar [data-otab="camb"]').click()); await p.waitForSelector('#card-cbll');
  let t = await card(); assert.match(t, /RIDOT 2\.4\.2\.6/i); assert.match(t, /Limit L\/1000/); assert.match(t, /carries a pedestrian load/);
  assert.ok(await p.evaluate(() => !!document.querySelector('#card-cbll a[data-psset="base.opt.llDefDen"]'))); ok('Camber tab: RIDOT L/1000 with the pedestrian load, the note and the link');
  await seed(1200); await p.reload(); await p.waitForSelector('#tabBar [data-otab]', { timeout: 90000 });
  await p.evaluate(() => document.querySelector('#tabBar [data-otab="camb"]').click()); await p.waitForSelector('#card-cbll');
  t = await card(); assert.match(t, /limit entered/i); assert.match(t, /Limit L\/1200/); ok('L/1200 entered: governs');
  assert.deepEqual(errs, [], 'console errors'); ok('0 console errors');
  console.log(`\n${n} passed`);
} finally { await b.close(); }
