#!/usr/bin/env node
// PS Bridge KEEPV (2026-12-08, the Steel Bridge app's KEEPV; engineer 2026-12-05 "do it"): an input change keeps the view of the output
// pane (apps/ps-bridge/index.html drawOut / kvKeep / kvApply, ui/drawings.js render / restoreView), headless Chromium, display only:
//   1. Drawings tab: a sheet chosen from the index, the pane wheeled down to the preview, the preview wheel-zoomed off centre and dragged; an
//      input change (girder f′c, Materials tab): the same sheet, zoom level, viewBox (pan) and pane scroll; Fit still fits and stays fitted;
//   2. Flexure tab: wheeled down, an input change: the same scroll; after the user wheels elsewhere, the next change keeps the new position;
//   3. 0 console errors.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const { b, p, errs } = await openPage(path.join(REPO, 'apps/ps-bridge/index.html'), { vw: 1400, vh: 1000, dsf: 1 });
const top = () => p.evaluate(() => document.querySelector('#outputPanel').scrollTop);
const view = () => p.evaluate(() => ({ sheet: document.querySelector('#dwg_sheet').value, vb: document.querySelector('.dwg-box svg').getAttribute('viewBox').split(/[\s,]+/).map(Number) }));
let fc = 8.5;
const change = async () => { fc = fc === 8.5 ? 8.0 : 8.5; await p.fill('[data-path="base.mat.fc"]', String(fc)); await p.press('[data-path="base.mat.fc"]', 'Tab'); await p.waitForTimeout(1500); };
const near = (a, c, tol) => a.length === c.length && a.every((x, i) => Math.abs(x - c[i]) <= tol * Math.max(1, Math.abs(c[i])));
try {
  await p.waitForSelector('#tabBar [data-otab]', { timeout: 90000 });
  await p.click('#inTabs [data-itab="mat"]'); await p.waitForTimeout(400);
  await p.click('#tabBar [data-otab="dwg"]'); await p.waitForSelector('.dwg-box svg', { timeout: 60000 });
  await p.click('.dwg-idx tr[data-dsheet]:nth-child(3) td.lft'); await p.waitForTimeout(500);
    await p.locator('.dwg-box svg').scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  const top0 = await top(); assert.ok(top0 > 100, `pane scrolled ${top0}`);
  const vfit = await view();
  const bx = await p.locator('.dwg-box svg').boundingBox();
  await p.mouse.move(bx.x + bx.width * 0.3, bx.y + 120); for (let i = 0; i < 4; i++) await p.mouse.wheel(0, -240);
  await p.waitForTimeout(150);
  await p.mouse.down(); await p.mouse.move(bx.x + bx.width * 0.3 + 90, bx.y + 160, { steps: 4 }); await p.mouse.up();
  const v0 = await view(), t1 = await top();
  assert.ok(v0.vb[2] < vfit.vb[2] / 2 && t1 === top0, JSON.stringify({ vfit, v0, t1, top0 }));
  await change();
  const v1 = await view(), t2 = await top();
  assert.equal(v1.sheet, v0.sheet, 'sheet kept'); assert.ok(near(v1.vb, v0.vb, 1e-4), `zoom and pan kept: ${v0.vb} -> ${v1.vb}`);
  assert.equal(t2, top0, 'output pane scroll kept (Drawings)');
  console.log('  ok   Drawings: sheet, zoom, pan and pane scroll kept across an input change');
  await p.click('.dwg-box [data-sdx="fit"]'); await p.waitForTimeout(150);
  const vf = await view(); assert.ok(near(vf.vb, vfit.vb, 1e-6), 'Fit');
  await change(); const vf2 = await view(); assert.ok(near(vf2.vb, vf.vb, 1e-6), JSON.stringify({ vf, vf2 }));
  console.log('  ok   Fit fits, and a fitted sheet stays fitted');
  await p.click('#tabBar [data-otab="flex"]'); await p.waitForTimeout(1200);
  const op = await p.locator('#outputPanel').boundingBox();
  await p.mouse.move(op.x + op.width - 30, op.y + 200);
  for (let i = 0; i < 8; i++) { await p.mouse.wheel(0, 150); await p.waitForTimeout(40); }
  await p.waitForTimeout(200);
  const f0 = await top(); assert.ok(f0 > 600, `flexure pane scrolled ${f0}`);
  await change(); assert.equal(await top(), f0, 'output pane scroll kept (Flexure)');
  await p.mouse.move(op.x + op.width - 30, op.y + 200); for (let i = 0; i < 3; i++) { await p.mouse.wheel(0, -150); await p.waitForTimeout(40); }
  await p.waitForTimeout(200);
  const f1 = await top(); assert.ok(f1 < f0, `wheeled up ${f1}`);
  await change(); assert.equal(await top(), f1, 'the new position kept after the user scrolled');
  console.log(`  ok   Flexure: pane scroll ${f0} then ${f1} px kept`);
  assert.deepEqual(errs, [], 'console errors'); console.log('  ok   0 console errors\n\n4 passed');
} catch (e) { console.log('FAIL', e.message, '\n console errors:', errs.slice(0, 5)); process.exitCode = 1; } finally { await b.close(); }
