#!/usr/bin/env node
// Browser smoke test of the calculated b_eff with an optional override (BEFF, 2026-11-25; engineer's choice "Calculated, optional
// override"; AASHTO LRFD 10th Ed. Art. 4.6.2.6.1). apps/steel-bridge/index.html, headless Chromium (tests/lib.mjs openPage), seeded with
// a project of two types on N_b = 5, bays 9.5 ft, overhangs 3.25 / 4.00 ft: Interior saved before 2026-11-25 (no beffOv) with b_eff 120 in
// (tributary 114 in), Exterior saved with beffOv false (G1 96 in, G5 105 in):
//   1. the load notice lists Interior as keeping its entered b_eff (calculated G2, G3, G4 114.0 in); the saved project has beffOv true
//      for Interior and still beff 120;
//   2. Girders & plates, Exterior: "Override b_eff" off, the value box disabled, the one-line b_eff of G1 (96.00) and G5 (105.00);
//      its link opens the worked b_eff on the Section properties tab (IOUT, 2026-12-04: the worked steps moved there from the input tab);
//      the screenshot sb-beff.png of the Selected type card (optional shot dir);
//   3. ticking the override saves beffOv true and the line reads the entered value; unticking returns to the widths;
//   4. Cross-section tab: the tributary width of G5 links to its worked b_eff (Section properties tab, #beff-G5);
//   5. Section properties: b_eff (G1) 96.00 in with its link; 0 console errors.
//   6. BEFF-2 (engineer's decision 2026-11-30), a second page: bays 9.5 / 7.0 / 7.0 / 9.5 ft, Interior on G2 and G4 only: the Interior card
//      works G3 (no type, its plates) at its own 84.00 in (Section properties tab); the Deflection tab's G3 note says b_eff 84.0 in, its own,
//      and links to #beff-G3.
//   node tests/smoke/steel-bridge-beff.mjs [shotDir]
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const shotDir = process.argv[2] || '';
const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
const saved = p => p.evaluate(() => JSON.parse(localStorage.getItem('sbd2.project.current') || '{}'));

// the seed: built the way the app builds a new project (engine/model.js newProject), written as the saved file text
const vm = await import('vm'), ctx = { console }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(REPO, 'apps/steel-bridge/engine/model.js'), 'utf8'), ctx);
const P0 = ctx.SBDModel.newProject(); P0.xs.ohR = 4.0; delete P0.girders[0].beffOv; P0.girders[0].beff = 120; P0.project.name = 'BEFF smoke';
const A = await openPage(FILE, { vw: 1440, vh: 1000, ls: { 'sbd2.project.current': ctx.SBDModel.exportJSON(P0) } });
try {
  const p = A.p;
  await p.waitForSelector('#tabBar [data-otab="loads"]');
  // 1. the one-time notice
  const toast = await p.evaluate(() => (document.getElementById('toast') || {}).innerText || '');
  assert.match(toast, /b_eff is now calculated/); assert.match(toast, /Interior 120\.0 in \(calculated: G2 114\.0, G3 114\.0, G4 114\.0 in\)/); assert.doesNotMatch(toast, /Exterior/);
  await p.click('#inTabs [data-itab="gird"]'); await p.waitForTimeout(300);
  let S = await saved(p); assert.equal(S.girders[0].beffOv, true); assert.equal(S.girders[0].beff, 120);
  // 2. Exterior: calculated per line
  await p.click('#inPanes [data-gsel="1"]'); await p.waitForTimeout(300);
  assert.equal(await p.isChecked('#i_beffOv'), false); assert.equal(await p.isDisabled('#inPanes [data-path="girders.1.beff"]'), true);
  assert.match(await p.innerText('#beffLine'), /calculated\): G1 96\.00 in, G5 105\.00 in/); assert.equal(await p.$$eval('#inPanes .steps', l => l.length), 0);
  await p.click('#inPanes #beffLine [data-beffgo="1:4"]'); await p.waitForSelector('#out #beff-G5', { timeout: 120000 });
  assert.equal(await p.evaluate(() => document.querySelector('#tabBar [data-otab="sec"]').getAttribute('aria-selected')), 'true');
  const g1 = await p.innerText('#beff-G1'), g5 = await p.innerText('#beff-G5');
  assert.match(g1, /96\.00/); assert.match(g5, /105\.00/); assert.match(g5, /4\.6\.2\.6\.1/);
  if (shotDir) { const card = (await p.$$('#inPanes [data-pane="gird"] section.sec'))[1]; await card.scrollIntoViewIfNeeded(); await card.screenshot({ path: path.join(shotDir, 'sb-beff.png') }); }
  // 3. the override
  await p.check('#i_beffOv'); await p.waitForTimeout(300);
  S = await saved(p); assert.equal(S.girders[1].beffOv, true); assert.equal(S.girders[1].beff, 96);
  assert.match(await p.innerText('#beffLine'), /entered value\): G1 96\.00 in, G5 96\.00 in/);
  await p.click('#tabBar [data-otab="sec"]'); await p.waitForFunction(() => /entered/.test((document.getElementById('beff-G5') || {}).innerText || ''), null, { timeout: 120000 });
  assert.match(await p.innerText('#beff-G5'), /96\.00/);
  if (shotDir) { const card = (await p.$$('#inPanes [data-pane="gird"] section.sec'))[1]; await card.screenshot({ path: path.join(shotDir, 'sb-beff-override.png') }); }
  await p.uncheck('#i_beffOv'); await p.waitForTimeout(300); S = await saved(p); assert.equal(S.girders[1].beffOv, false); assert.match(await p.innerText('#beffLine'), /G5 105\.00/);
  // 4. Cross-section tab link
  await p.click('#tabBar [data-otab="flex"]'); await p.waitForTimeout(300);
  await p.click('#inTabs [data-itab="xsec"]'); await p.waitForTimeout(300);
  await p.click('#inPanes [data-beffgo="1:4"]'); await p.waitForSelector('#out #beff-G5', { timeout: 120000 });
  assert.equal(await p.evaluate(() => document.querySelector('#tabBar [data-otab="sec"]').getAttribute('aria-selected')), 'true'); assert.match(await p.innerText('#beff-G5'), /105\.00/);
  // 5. Section properties
  await p.click('#tabBar [data-otab="sec"]'); await p.evaluate(() => window.SBDSubTabs.pick('Section'));   // the b_eff line is on the Section sub-tab (SUBT)
  await p.waitForSelector('#out [data-beffgo]', { timeout: 120000 });
  const t = await p.innerText('#out'); assert.match(t, /beff \(G1\)\s*96\.00 in/);
  assert.deepEqual(A.errs, [], 'console errors');
} finally { await A.b.close(); }
// 6. BEFF-2: a line with no girder type takes its own b_eff
const P2 = ctx.SBDModel.newProject(); P2.xs.bays = [9.5, 7.0, 7.0, 9.5]; P2.girders[0].lines = [1, 3]; P2.project.name = 'BEFF-2 smoke';
const B2 = await openPage(FILE, { vw: 1440, vh: 1000, ls: { 'sbd2.project.current': ctx.SBDModel.exportJSON(P2) } });
try {
  const p = B2.p;
  await p.waitForSelector('#tabBar [data-otab="loads"]');
  await p.click('#inTabs [data-itab="gird"]'); await p.waitForTimeout(300); await p.click('#inPanes [data-gsel="0"]'); await p.waitForTimeout(300);
  assert.match(await p.innerText('#beffLine'), /G2 99\.00 in, G4 99\.00 in; line with no girder type that takes its plates \(Deflection tab\), its own: G3 84\.00 in/);
  await p.click('#tabBar [data-otab="sec"]'); await p.evaluate(() => window.SBDSubTabs.pick('Effective width'));   // SUBT
  await p.waitForSelector('#out #beff-G3', { timeout: 120000 });
  assert.match(await p.innerText('#beff-G2'), /99\.00/); const g3 = await p.innerText('#beff-G3'); assert.match(g3, /84\.00/); assert.match(g3, /7\.000\s*\+\s*7\.000/);
  assert.match(await p.innerText('#beffWork'), /no girder type that takes the plates of Interior/);
  await p.click('#tabBar [data-otab="defl"]'); await p.waitForSelector('#df_line'); await p.selectOption('#df_line', '2'); await p.waitForTimeout(400);
  const t = await p.innerText('#out'); assert.match(t, /no plate girder of its own/); assert.match(t, /beff = 84\.0 in \(its own tributary width/);
  await p.click('#out [data-beffgo="0:2"]'); await p.waitForSelector('#out #beff-G3', { timeout: 120000 }); assert.equal(await p.evaluate(() => document.querySelector('#tabBar [data-otab="sec"]').getAttribute('aria-selected')), 'true');
  assert.deepEqual(B2.errs, [], 'console errors');
} finally { await B2.b.close(); }
console.log('steel-bridge-beff: all checks pass');
