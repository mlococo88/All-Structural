#!/usr/bin/env node
// SBGXS (2026-12-29, engineer request): the "Plates and dimensions" sub-tab of the Section properties tab (apps/steel-bridge/ui/gfxdet.js
// girderSection), headless Chromium, display only:
//   1. the sub-tab shows the dimensioned cross-section of the selected plate segment and its tables; other sub-tabs do not;
//   2. a segment button selects that plate segment (the figure, the tables, the tab's own section properties) and the sub-tab stays open;
//   3. a changed plate shows in the figure after the tab updates; the Total steel § opens the worked step of A;
//   4. Download DXF saves the girder section of the segment; phone width: the figure fits, short callouts; 0 console errors.
//   node tests/smoke/steel-bridge-girder-xsection.mjs [--shots dir]
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED, SBD_DEFAULT } from './sbd-seed.mjs';

const t0 = Date.now(), FILE = path.join(REPO, 'apps/steel-bridge/index.html'), si = process.argv.indexOf('--shots'), SHOTS = si > 0 ? process.argv[si + 1] : null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const SUB = 'Plates and dimensions', segs = SBD_DEFAULT.girders[0].segments;
const { b, p, errs } = await openPage(FILE, { vw: 1500, vh: 1000, ls: { ...SBD_SEED } });
const fig = () => p.$eval('#dt-gxs .vk-fig svg', x => x.textContent), wait = f => p.waitForFunction(f, null, { timeout: 30000 });
try {
  await p.click('#tabBar [data-otab="sec"]'); await p.waitForSelector(`#out .subTabs button[data-subt="${SUB}"]`, { timeout: 60000 });
  await p.waitForSelector('#dt-gxs', { state: 'attached', timeout: 30000 }); assert.equal(await p.isVisible('#dt-gxs'), false, 'not on the Section sub-tab');
  await p.click(`#out .subTabs button[data-subt="${SUB}"]`); await p.waitForSelector('#dt-gxs .vk-fig svg', { state: 'visible' });
  let t = await fig(); ['Top flange 16 × 3/4 in', 'Web 60 × 9/16 in', 'Bottom flange 16 × 1 1/8 in', 'd = 61 7/8 in', 'Haunch 2 in', 'Deck 8 1/2 in total'].forEach(q => assert.ok(t.includes(q), `${q} in ${t}`));
  const W = await p.$eval('#dt-gxs .vk-fig', f => { const r = f.querySelector('svg').getBoundingClientRect(), q = f.getBoundingClientRect(); return { svg: r.width, fig: q.width, h: r.height }; }); assert.ok(W.svg <= W.fig + 1 && W.h > 200, JSON.stringify(W));
  if (SHOTS) await (await p.$('#dt-gxs')).screenshot({ path: path.join(SHOTS, 'gxs-1.png') });
  console.log('  ok   the sub-tab shows the dimensioned section of segment 1');

  await p.click('#dt-gxs [data-vkseg="1"]'); await wait(() => /segment 2 /.test((document.querySelector('#dt-gxs h3') || {}).textContent || ''));
  await wait(() => { const q = document.querySelector('#out .subTabs button.on'); return q && q.textContent === 'Plates and dimensions'; }); assert.ok(await p.isVisible('#dt-gxs'), 'still open');
  t = await fig(); assert.ok(t.includes('Top flange 18 × 1 1/2 in') && t.includes('Bottom flange 18 × 2 in'), t);
  const A = segs[1].topB * segs[1].topT + segs[1].D * segs[1].tw + segs[1].botB * segs[1].botT, txt = await p.$eval('#out', x => x.textContent);
  assert.ok((await p.$eval('#dt-gxs', x => x.textContent)).includes(A.toFixed(2)), 'area'); assert.ok(/segment 2 \(x = 88\.00/.test(txt), 'the tab is on segment 2'); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('sbd2.ui')).seg), 1);
  console.log('  ok   a segment button selects that plate segment for the whole tab; the sub-tab stays open');

  await p.click('#dt-gxs a[href="#st-sec.s.A"]'); await wait(() => document.querySelector('#out .subTabs button.on').textContent === 'Worked steps'); assert.ok(await p.isVisible('[id="st-sec.s.A"]'), 'the step of A');
  await p.click(`#out .subTabs button[data-subt="${SUB}"]`); await p.waitForSelector('#dt-gxs .vk-fig svg', { state: 'visible' });
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#dt-gxs [data-vkdxf]')]), dxf = fs.readFileSync(await dl.path(), 'utf8'); assert.match(dl.suggestedFilename(), /\.dxf$/); assert.ok(dxf.includes('TOP FL. 18" x 1 1/2"') && dxf.includes('BOT. FL. 18" x 2"'), 'segment 2 in the DXF');
  console.log('  ok   the § of the total area opens its worked step; Download DXF is the section of segment 2');

  // a changed plate: the project saved with a 20 x 2 1/4 bottom flange on segment 2, reloaded on the same sub-tab, at phone width
  await p.evaluate(() => { const k = 'sbd2.project.current', P = JSON.parse(localStorage.getItem(k)); Object.assign(P.girders[0].segments[1], { botB: 20, botT: 2.25 }); window.__k = [k, JSON.stringify(P)]; });
  const kv = await p.evaluate(() => window.__k); await p.close(); 
  const q = await openPage(FILE, { vw: 390, vh: 900, ls: { ...SBD_SEED, [kv[0]]: kv[1], 'sbd2.ui': JSON.stringify({ otab: 'sec', g: 0, seg: 1 }), 'sbd2.subTab': JSON.stringify({ sec: SUB }) } });
  await q.p.click('#tabBar [data-otab="sec"]'); await q.p.waitForSelector('#dt-gxs .vk-fig svg', { state: 'visible', timeout: 60000 }); t = await q.p.$eval('#dt-gxs .vk-fig svg', x => x.textContent); assert.ok(t.includes('BF 20 × 2 1/4') && t.includes('TF 18 × 1 1/2'), t);
  const ov = await q.p.$eval('#dt-gxs', r => ({ w: r.scrollWidth, c: r.clientWidth, s: r.querySelector('.vk-fig svg').getBoundingClientRect().width })); assert.ok(ov.w <= ov.c + 1 && ov.s <= ov.c + 1, JSON.stringify(ov));
  if (SHOTS) await (await q.p.$('#dt-gxs')).screenshot({ path: path.join(SHOTS, 'gxs-phone.png') });
  console.log('  ok   a changed plate is drawn; phone width: the figure fits with short callouts');
  assert.deepEqual([...errs, ...q.errs], []); await q.b.close();
  console.log(`steel-bridge-girder-xsection: all passed, 0 console errors (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
} catch (e) { console.error('FAIL', e.message); process.exitCode = 1; } finally { await b.close(); }
