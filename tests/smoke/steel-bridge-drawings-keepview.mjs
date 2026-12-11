#!/usr/bin/env node
// KEEPV (2026-12-04, engineer's request): an input change keeps the view of the output pane (apps/steel-bridge/index.html drawOut,
// ui/drawings.js render / restoreView), headless Chromium (tests/lib.mjs openPage), display only:
//   1. Drawings tab: the FS1 sheet chosen from the index, the output pane wheeled down to the preview, the preview wheel-zoomed off
//      centre and dragged; an input change (deck haunch, Cross-section & loads tab) redraws the tab out of date (FS1 needs results, the
//      tab shows the cover sheet meanwhile) and calculates again: the FS1 sheet comes back with the same zoom level and viewBox (pan) and
//      the pane at the same scroll position; Fit still fits, and a fitted sheet stays fitted across the next change;
//   2. Flexure tab: wheeled down, an input change (drawn short while out of date, then recalculated): the same scroll position; after the
//      user wheels elsewhere, the next change keeps the new position;
//   3. 0 console errors.
//   node tests/smoke/steel-bridge-drawings-keepview.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED, SBD_SUBALL } from './sbd-seed.mjs';

const t0 = Date.now();
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1400, vh: 1000, ls: { ...SBD_SUBALL, ...SBD_SEED } });
const top = () => p.evaluate(() => document.querySelector('#outputPanel').scrollTop);
const view = () => p.evaluate(() => ({ sheet: document.querySelector('#dwg_sheet').value, L: window.SBDDrawingsUI.viewer().level(), vb: document.querySelector('.dwg-box svg').getAttribute('viewBox').split(' ').map(Number) }));
let hv = 2.0;
const change = async () => { hv = hv === 2.0 ? 2.5 : 2.0; await p.fill('[data-path="deck.haunch"]', String(hv)); await p.press('[data-path="deck.haunch"]', 'Tab'); };
const recalculated = async (tab) => {   // out of date first (or already back), then calculated again
  await p.waitForTimeout(300);
  if (tab === 'dwg') await p.waitForFunction(() => /Results: calculated/.test(document.querySelector('#out').innerText) && document.querySelector('#dwg_sheet').value !== 'cover', null, { timeout: 180000 });
  else await p.waitForFunction(() => { const s = document.querySelector('#out .alert.stale'); return !s || s.hidden; }, null, { timeout: 60000 });
  await p.waitForTimeout(400);   // the preview's view is put back in the next animation frame
};
const near = (a, c, tol) => a.every((x, i) => Math.abs(x - c[i]) <= tol * Math.max(1, Math.abs(c[i])));
try {
  await p.click('#inTabs [data-itab="xsec"]');
  await p.click('#tabBar [data-otab="dwg"]');
  await p.waitForFunction(() => /Results: calculated/.test(document.querySelector('#out').innerText), null, { timeout: 180000 });
  await p.click('.dwg-idx tr[data-dsheet^="spl"] td.lft');
  await p.waitForTimeout(200);
  // 1. wheel the pane down until the preview's top is near the pane's top, then zoom off centre and pan
  const op = await p.locator('#outputPanel').boundingBox();
  await p.mouse.move(op.x + op.width - 30, op.y + 200);
  const dy = (await p.locator('.dwg-box').boundingBox()).y - op.y - 40;
  await p.mouse.wheel(0, dy); await p.waitForTimeout(100);
  await p.waitForTimeout(200);
  const top0 = await top(); assert.ok(top0 > 100, `pane scrolled ${top0}`);
  const bx = await p.locator('.dwg-box svg').boundingBox();
  await p.mouse.move(bx.x + bx.width * 0.3, bx.y + bx.height * 0.35); for (let i = 0; i < 4; i++) await p.mouse.wheel(0, -240);
  await p.waitForTimeout(150);
  await p.mouse.down(); await p.mouse.move(bx.x + bx.width * 0.3 + 90, bx.y + bx.height * 0.35 + 40, { steps: 4 }); await p.mouse.up();
  const v0 = await view(), t1 = await top();
  assert.ok(/^spl/.test(v0.sheet) && v0.L > 2 && t1 === top0, JSON.stringify({ v0, t1, top0 }));
  await change(); await recalculated('dwg');
  const v1 = await view(), t2 = await top();
  assert.equal(v1.sheet, v0.sheet, 'sheet kept');
  assert.ok(Math.abs(v1.L / v0.L - 1) < 1e-6, `zoom kept: ${v0.L} -> ${v1.L}`);
  assert.ok(near(v1.vb, v0.vb, 1e-4), `pan kept: ${v0.vb} -> ${v1.vb}`);
  assert.equal(t2, top0, 'output pane scroll kept (Drawings)');
  // Fit still fits; a fitted sheet stays fitted
  await p.click('.dwg-box [data-sdx="fit"]');
  const vf = await view(); assert.ok(Math.abs(vf.L - 1) < 1e-9, 'Fit');
  await change(); await recalculated('dwg');
  const vf2 = await view(); assert.ok(Math.abs(vf2.L - 1) < 1e-9 && near(vf2.vb, vf.vb, 1e-6) && vf2.sheet === v0.sheet, JSON.stringify({ vf, vf2 }));
  // 2. Flexure tab: drawn short while out of date (the scroll used to clamp to the top), then recalculated
  await p.click('#tabBar [data-otab="flex"]'); await recalculated('flex');
  await p.mouse.move(op.x + op.width - 30, op.y + 200);
  for (let i = 0; i < 8; i++) { await p.mouse.wheel(0, 150); await p.waitForTimeout(40); }
  await p.waitForTimeout(200);
  const f0 = await top(); assert.ok(f0 > 600, `flexure pane scrolled ${f0}`);
  await change(); await recalculated('flex');
  assert.equal(await top(), f0, 'output pane scroll kept (Flexure)');
  await p.mouse.move(op.x + op.width - 30, op.y + 200); for (let i = 0; i < 3; i++) { await p.mouse.wheel(0, -150); await p.waitForTimeout(40); }
  await p.waitForTimeout(200);
  const f1 = await top(); assert.ok(f1 < f0, `wheeled up ${f1}`);
  await change(); await recalculated('flex');
  assert.equal(await top(), f1, 'the new position kept after the user scrolled');
  assert.deepEqual(errs, [], 'console errors');
  console.log(`ok  Drawings: sheet ${v0.sheet}, zoom ${(v0.L * 100).toFixed(0)} % and pan kept, pane scroll ${top0} px kept across an input change; Fit kept; Flexure: pane scroll ${f0} then ${f1} px kept; 0 console errors (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
} catch (e) {
  console.log('FAIL', e.message, '\n console errors:', errs.slice(0, 5)); process.exitCode = 1;
} finally { await b.close(); }
