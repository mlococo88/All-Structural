// Browser smoke test of the Flexure tab's flange-stress chart along the girder (F2P, 2026-12-09; ui/alonggfx.js flexStress / stressSpec,
// ui/gfxa.js flexure bldS, report/builders.js flexStressFig): the card draws one line per series from the location rows, the values it plots
// are the rows' GS12 demands / capacities and r.str (nothing computed), the read-out, the chips, Download DXF, and the figure in the Report.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SUBALL } from './sbd-seed.mjs';   // SUBT: every output tab on All

const SHOTS = process.env.SHOTS || '';
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1400, vh: 1000, ls: { ...SBD_SUBALL } });
try {
  await p.waitForSelector('#tabBar [data-otab="flex"]');
  const settle = (t = 240000) => p.waitForFunction(() => !document.querySelector('#out .alert.stale:not([hidden])') && !/Calculating|updating/.test((document.querySelector('#autoMsg') || {}).textContent || '') && !/Calculating/.test(((document.querySelector('#out') || {}).innerText || '').slice(0, 400)), null, { timeout: t });
  await p.click('#tabBar [data-otab="flex"]'); await settle();
  await p.waitForSelector('#gfx_fx .gfx-s .vk-fig svg', { timeout: 180000 });
  const st = await p.evaluate(() => {
    const card = document.querySelector('#gfx_fx .gfx-s .va-card'), svg = card.querySelector('.vk-fig svg');
    return { title: card.querySelector('h3').textContent, lines: svg.querySelectorAll('polyline').length, chips: [...card.querySelectorAll('[data-vkchip]')].map(c => c.getAttribute('data-vkchip')), cap: card.innerText };
  });
  assert.match(st.title, /Flange stresses along the girder/);
  assert.deepEqual(st.chips, ['fsS:svt', 'fsS:svb', 'fsS:svtL', 'fsS:svbL', 'fsU:stt', 'fsU:stb']);
  assert.ok(st.lines >= 6, 'six series lines: ' + st.lines);
  assert.match(st.cap, /0\.95R/);
  // the plotted values are the rows' (stressData reads them; compare with the rows directly)
  const chk = await p.evaluate(() => { const R = window.SBDFlexureUI.build({ P: window.SBDModel.defaultProject(), g: 0, src: 'analysis', method: 'auto' }); if (R.err) return { err: R.err };
    const D = window.SBDAlongGfx.stressData(R); return { n: D.rows.length, ok: D.rows.every((q, i) => { const c = k => q.r.checks.find(z => z.id === 'GS12' && z.key === k);
      return D.sv[0].pts[i][1] === c('svt').demand && D.sv[1].pts[i][1] === c('svb').demand && D.sv[2].pts[i][1] === c('svt').capacity && D.sv[3].pts[i][1] === c('svb').capacity && D.st[0].pts[i][1] === q.r.str.top && D.st[1].pts[i][1] === q.r.str.bot && D.sv[0].pts[i][0] === q.r.x; })
      && D.rows.every((q, i) => !i || D.rows[i - 1].r.x <= q.r.x) }; });
  assert.ok(!chk.err, chk.err); assert.ok(chk.n > 10, 'locations ' + chk.n); assert.equal(chk.ok, true, 'plotted values are the rows\' GS12 demand / capacity and r.str, sorted by x');
  // read-out on hover
  await p.locator('#gfx_fx .gfx-s .vk-fig svg').scrollIntoViewIfNeeded(); const bx = await p.locator('#gfx_fx .gfx-s .vk-fig svg').boundingBox(); await p.mouse.move(bx.x + bx.width * 0.4, bx.y + bx.height * 0.6); await p.waitForTimeout(200);
  const rd = await p.evaluate(() => document.querySelector('#gfx_fx .gfx-s .vk-read').textContent); assert.match(rd, /Service II, top [\d.]+ \/ [\d.]+, bottom .* Strength I f/);
  // a chip hides its line
  const n0 = st.lines; await p.click('#gfx_fx .gfx-s [data-vkchip="fsU:stt"]'); await p.waitForTimeout(200);
  assert.equal(await p.evaluate(() => document.querySelectorAll('#gfx_fx .gfx-s .vk-fig svg polyline').length), n0 - 1, 'chip hides f_top'); await p.click('#gfx_fx .gfx-s [data-vkchip="fsU:stt"]'); await p.waitForTimeout(200);
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.locator('#gfx_fx .gfx-s .va-card').screenshot({ path: path.join(SHOTS, 'flex-stress.png') }); }
  // Download DXF
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#gfx_fx .gfx-s [data-vadxf]')]); const txt = fs.readFileSync(await dl.path(), 'utf8');
  assert.ok(/SERVICE II FLANGE STRESSES/.test(txt) && /STRENGTH I FACTORED STRESSES/.test(txt) && /EOF/.test(txt), 'DXF'); assert.match(dl.suggestedFilename(), /flexure-stresses/);
  // the Report's Flexure section has the figure
  await p.click('#tabBar [data-otab="rpt"]'); await p.click('#rp_build'); await p.waitForSelector('.rp-doc .rp-step', { timeout: 240000 });
  const fig = await p.evaluate(() => { const c = [...document.querySelectorAll('.rp-doc figcaption, .rp-doc .rp-cap, .rp-doc .rp-fig *')].find(e => /Flange stresses along/.test(e.textContent)); const f = c && c.closest('figure, .rp-fig');
    return c ? { t: c.textContent.trim().slice(0, 80), svg: !!(f && f.querySelector('svg[aria-label^="Flange stresses"]')) } : { t: '', svg: false, any: /Flange stresses along/.test(document.querySelector('.rp-doc').innerText) }; });
  assert.match(fig.t, /^Figure \d+\.\d+: Flange stresses along/, JSON.stringify(fig)); assert.ok(fig.svg, 'report figure SVG');
  assert.deepEqual(errs, [], 'console errors');
  console.log(`ok  flexure flange-stress chart: ${st.lines} lines, chips, read-out, DXF ${txt.length} bytes; report figure "${fig.t.slice(0, 40)}…"`);
} finally { await b.close(); }
