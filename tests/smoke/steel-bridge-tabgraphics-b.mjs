#!/usr/bin/env node
// SBVZB (2026-11-10): Shear, Fatigue (both), Welds and Rating are data-viz cards (fitted, click areas, Download DXF = the old drawing).
// Browser smoke test of the tab graphics B (engine/tabgraphics-b.js, ui/tabgraphics-b.js) in apps/steel-bridge/index.html, built-in project (with one field
// splice), headless Chromium (tests/lib.mjs openPage). For each of the Shear & stiffeners, Fatigue & studs, Cross-frames, Welds, Field splices, Rating
// tabs and the Report summary: calculate, the graphic appears (SVG with text and lines), the wheel zooms, a click on the graphic selects the tab's own
// row (the table row gets class "sel"), Download DXF is a valid file with the highlight layers; 0 console errors. Screenshots (screen and print) into
// the folder SHOTS when it is set.
//   SHOTS=/path/to/folder node tests/smoke/steel-bridge-tabgraphics-b.mjs
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SUBALL } from './sbd-seed.mjs';   // SUBT: every output tab on All
import { loadShared } from '../engine/harness.mjs';

const SHOTS = process.env.SHOTS || '';
const W = loadShared(path.join(REPO, 'apps/steel-bridge/engine/model.js'));
const P0 = W.SBDModel.defaultProject(); P0.framing = { ...W.SBDModel.defaultFraming(), splices: [82] };
const t0 = Date.now();
const { b, p, errs, blocked } = await openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1400, vh: 1000, ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(JSON.parse(JSON.stringify(P0))) } });
const shot = async (name, sel) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true });
  for (const media of ['screen', 'print']) { await p.emulateMedia({ media }); await p.waitForTimeout(150);
    const el = sel ? await p.$(sel) : null; if (el) { await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: path.join(SHOTS, `${name}-${media}.png`) }); } else await p.screenshot({ path: path.join(SHOTS, `${name}-${media}.png`) }); }
  await p.emulateMedia({ media: 'screen' }); };
const done = [];
try {
  await p.waitForSelector('#tabBar [data-otab="shear"]');
  const gfx = name => `#out [data-gfxb="${name}"] svg`;
  const vb = name => p.$eval(gfx(name), s => s.getAttribute('viewBox'));
  // the drawing point (x, y of region r) on the screen, then click it
  const clickRegion = async (name, k, i) => {
    const pt = await p.evaluate(([name, k, i]) => { const H = window.SBDTabGfxBUI.handles[name], g = H.graphic, r = g.regions.find(q => q.k === k && q.i === i); if (!r) return null; const b = g.D.bbox(), pad = 0.02 * Math.max(b[2] - b[0], b[3] - b[1]), ox = b[0] - pad, oy = b[3] + pad;
      const sv = H.el, m = sv.getScreenCTM(), q = sv.createSVGPoint(); q.x = (r.x0 + r.x1) / 2 - ox; q.y = oy - (r.y0 + r.y1) / 2; const c = q.matrixTransform(m); return { x: c.x, y: c.y, vw: innerWidth, vh: innerHeight }; }, [name, k, i]);
    assert.ok(pt, `region ${k}:${i} of ${name}`); await p.evaluate(([name]) => window.SBDTabGfxBUI.handles[name].el.scrollIntoView({ block: 'center' }), [name]); await p.waitForTimeout(100);
    const pt2 = await p.evaluate(([name, k, i]) => { const H = window.SBDTabGfxBUI.handles[name], g = H.graphic, r = g.regions.find(q => q.k === k && q.i === i), b = g.D.bbox(), pad = 0.02 * Math.max(b[2] - b[0], b[3] - b[1]), ox = b[0] - pad, oy = b[3] + pad;
      const sv = H.el, m = sv.getScreenCTM(), q = sv.createSVGPoint(); q.x = (r.x0 + r.x1) / 2 - ox; q.y = oy - (r.y0 + r.y1) / 2; const c = q.matrixTransform(m); return { x: c.x, y: c.y }; }, [name, k, i]);
    await p.mouse.click(pt2.x, pt2.y); await p.waitForTimeout(700);
  };
  // DETC (2026-11-10): the detail drawings and the splice (shear-detail, shear-bearing, crossframe, weld-detail, splice) are option C cards (ui/gfxdet.js): an SVG fitted
  // to the card (no zoom buttons, no viewer), shapes and texts drawn, Download DXF = the CAD drawing (handles[name].dxf(), the same text the download saves)
  const commonDet = async (tab, name) => {
    const s0 = `#out [data-gfxb="${name}"] .vk-det`; await p.waitForSelector(s0 + ' svg', { timeout: 240000 });
    const info = await p.$eval(s0, r => ({ texts: r.querySelectorAll('svg text').length, shapes: r.querySelectorAll('svg line,svg polyline,svg polygon,svg circle,svg rect').length, zoom: r.querySelectorAll('.sdx-btns,.sdx-view').length,
      w: r.querySelector('svg').getBoundingClientRect().width, cw: r.clientWidth }));
    assert.ok(info.texts >= 4 && info.shapes >= 6 && info.zoom === 0 && info.w <= info.cw + 1, `${tab}/${name}: card ${JSON.stringify(info)}`);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click(s0 + ' [data-vkdxf]')]); const txt = fs.readFileSync(await dl.path(), 'utf8');
    assert.equal(txt, await p.evaluate(n => window.SBDTabGfxBUI.handles[n].dxf(), name), `${tab}/${name}: Download DXF = the CAD drawing`); assert.ok(/SECTION/.test(txt) && /EOF/.test(txt) && /S-ANNO-TEXT/.test(txt), `${tab}/${name}: DXF`);
    done.push(`${tab}/${name}`); return txt;
  };
  const common = async (tab, name, extra) => {   // zoom and DXF on the mounted graphic `name`
    await p.waitForSelector(`#out [data-gfxb="${name}"] svg`, { timeout: 240000 }); if (await p.$(`#out [data-gfxb="${name}"] .vk-det`)) return commonDet(tab, name);
    await p.waitForSelector(gfx(name), { timeout: 240000 });
    const svgInfo = await p.$eval(gfx(name), s => ({ texts: s.querySelectorAll('text').length, shapes: s.querySelectorAll('line,polyline,polygon,circle').length }));
    assert.ok(svgInfo.texts > 8 && svgInfo.shapes > 20, `${tab}/${name}: drawn ${JSON.stringify(svgInfo)}`);
    await p.$eval(gfx(name), s => s.scrollIntoView({ block: 'center' })); const box = await p.locator(`#out [data-gfxb="${name}"] .sdx-view`).boundingBox(); const v0 = await vb(name);
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.wheel(0, -500); await p.waitForTimeout(100);
    assert.notEqual(await vb(name), v0, `${tab}/${name}: wheel zoom`); const yTop = await p.evaluate(() => document.querySelector('#tabBar').getBoundingClientRect().bottom); await p.mouse.dblclick(box.x + 40, Math.max(box.y + 40, yTop + 20));   // below the sticky output tab bar (two rows of tabs: a tall graphic's top can be under it) await p.waitForTimeout(100); assert.equal(await vb(name), v0, `${tab}/${name}: double-click fits`);
    const txt = await p.evaluate(n => window.SBDTabGfxBUI.handles[n].dxf(), name); assert.ok(/SECTION/.test(txt) && /EOF/.test(txt) && /S-GRDR|S-ANNO-TEXT/.test(txt), `${tab}/${name}: DXF`);
    const dl = await p.$(`#out [data-gfxb="${name}"] [data-sbg="dxf"]`); assert.ok(dl, 'Download DXF button'); done.push(`${tab}/${name}`); return txt;
  };
  // SBVZB (2026-11-10): shear, fatigue, fatigue-chart, welds and rating are data-viz cards (ui/vizalong.js): a fitted SVG (no zoom buttons), click areas in
  // px (H.R.regs, value { k, i }), Download DXF = the old drawing (SharedDxf.download captured); tests/smoke/steel-bridge-dxf-unchanged.mjs checks it byte for byte
  const VIZ = new Set(['shear', 'fatigue', 'fatigue-chart', 'welds', 'rating']);
  const clickV = async (name, k, i) => { await p.evaluate(n => window.SBDTabGfxBUI.handles[n].el.scrollIntoView({ block: 'center' }), name); await p.waitForTimeout(100);
    const pt = await p.evaluate(([n, k, i]) => { const H = window.SBDTabGfxBUI.handles[n], r = H.R.regs.find(q => q.v && q.v.k === k && q.v.i === i); if (!r) return null; const sv = H.el.querySelector('.vk-fig svg'), m = sv.getScreenCTM(), q = sv.createSVGPoint();
      q.x = (r.x0 + r.x1) / 2; q.y = (r.y0 + r.y1) / 2; const c = q.matrixTransform(m); return { x: c.x, y: c.y }; }, [name, k, i]);
    assert.ok(pt, `region ${k}:${i} of ${name}`); await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(700); };
  const commonV = async (tab, name) => { const sel = `#out [data-gfxb="${name}"] .va-card .vk-fig svg`; await p.waitForSelector(sel, { timeout: 240000 });
    const info = await p.$eval(sel, s => ({ texts: s.querySelectorAll('text').length, shapes: s.querySelectorAll('line,polyline,polygon,circle,rect').length })); assert.ok(info.texts > 8 && info.shapes > 20, `${tab}/${name}: drawn ${JSON.stringify(info)}`);
    assert.equal(await p.$(`#out [data-gfxb="${name}"] .sdx-btns`), null, `${tab}/${name}: no zoom buttons`);
    await p.evaluate(() => { window.__dxf = []; window.__dl0 = window.__dl0 || window.SharedDxf.download; window.SharedDxf.download = t => window.__dxf.push(t); });
    await p.$eval(`#out [data-gfxb="${name}"] [data-vadxf]`, b => b.click()); const txt = await p.evaluate(() => { window.SharedDxf.download = window.__dl0; return window.__dxf[0] || ''; }); assert.ok(/SECTION/.test(txt) && /EOF/.test(txt) && /S-GRDR|S-ANNO-TEXT/.test(txt), `${tab}/${name}: DXF`);
    const bx = await p.locator(sel).boundingBox(); await p.mouse.move(bx.x + bx.width * 0.5, bx.y + bx.height * 0.5); await p.waitForTimeout(80);
    done.push(`${tab}/${name}`); return txt; };
  const selRow = async (attr, val) => assert.ok(await p.$(`#out tr[${attr}="${val}"].sel`), `row ${attr}=${val} selected`);

  // AUTO (2026-11-09): an output tab runs itself when selected; settle() waits until it is no longer out of date and no run is pending
  const settle = (t = 240000) => p.waitForFunction(() => !document.querySelector('#out .alert.stale:not([hidden])') && !/Calculating|updating/.test((document.querySelector('#autoMsg') || {}).textContent || '') && !/Calculating/.test(((document.querySelector('#out') || {}).innerText || '').slice(0, 400)), null, { timeout: t });
  // ---- Shear & stiffeners
  await p.click('#tabBar [data-otab="shear"]'); await settle(); const t1 = await commonV('shear', 'shear'); await common('shear', 'shear-detail'); await common('shear', 'shear-bearing');
  assert.ok(/S-RATIO-OK/.test(t1) && /S-GRDR-STIF/.test(t1)); await clickV('shear', 'pan', 30); await selRow('data-sh', 'pan:30'); await commonV('shear', 'shear'); await clickV('shear', 'bs', 1); await selRow('data-sh', 'bs:1');
  await clickV('shear', 'loc', 20); await selRow('data-sh', 'loc:20'); await shot('shear', '#out [data-gfxb="shear"]');
  // ---- Fatigue & studs
  await p.click('#tabBar [data-otab="fat"]'); await settle(); await commonV('fat', 'fatigue'); await commonV('fat', 'fatigue-chart'); await clickV('fatigue', 'fa', 3); await selRow('data-fa', 'fa:3'); await clickV('fatigue-chart', 'fa', 5); await selRow('data-fa', 'fa:5'); await shot('fatigue-chart', '#out [data-gfxb="fatigue-chart"]'); await shot('fatigue', '#out [data-gfxb="fatigue"]');
  // ---- Cross-frames
  await p.click('#tabBar [data-otab="cf"]'); const tcf = await common('cf', 'crossframe'); assert.ok(/S-GOV/.test(tcf), 'the governing members are on S-GOV'); await shot('crossframes', '#out [data-gfxb="crossframe"]');
  // ---- Welds
  await p.click('#tabBar [data-otab="wt"]'); await settle(); await commonV('wt', 'welds'); await common('wt', 'weld-detail'); await clickV('welds', 'fw', 3); await selRow('data-wt', 'fw:3'); await clickV('welds', 'tr', 2); await selRow('data-wt', 'tr:2'); await shot('welds', '#out [data-gfxb="welds"]');
  // ---- Field splices
  await p.click('#tabBar [data-otab="spl"]'); await settle(); const tsp = await common('spl', 'splice'); assert.ok(/S-GOV/.test(tsp), 'the governing group is on S-GOV'); await shot('splices', '#out [data-gfxb="splice"]');
  // DETC (d): the splice strip is an option C card; a click on a splice selects it (the strip's selected pill), Download DXF = the CAD strip
  { await p.waitForSelector('#out [data-gfxb="splice-strip"] .vk-det [data-fs="0"]', { state: 'attached' }); await p.$eval('#out [data-gfxb="splice-strip"] [data-fs="0"]', e => e.scrollIntoView({ block: 'center' }));
    await p.click('#out [data-gfxb="splice-strip"] [data-fs="0"]', { force: true }); await p.waitForTimeout(700); await p.waitForSelector('#out [data-gfxb="splice-strip"] svg rect.pill', { state: 'attached' });
    await commonDet('spl', 'splice-strip'); }
  // ---- Rating
  await p.click('#tabBar [data-otab="rt"]'); await settle(); await commonV('rt', 'rating'); const rowsN = await p.evaluate(() => window.SBDTabGfxBUI.handles.rating.R.regs.length); assert.ok(rowsN > 40, 'rating click areas');
  await clickV('rating', 'rt', await p.evaluate(() => window.SBDTabGfxBUI.handles.rating.R.regs[40].v.i)); assert.ok(await p.$('#out tr[data-rt].sel'), 'a rating row selected'); await shot('rating', '#out [data-gfxb="rating"]');
  // ---- Report: the summary section carries the figure
  await p.click('#tabBar [data-otab="rpt"]'); await p.click('#rp_build'); await p.waitForSelector('#out .rp-fig svg', { timeout: 240000 });
  // the summary figure by its caption: since PR #1645 the Report's first figure is the verdict banner of the executive summary (2 texts), and since PR #1668
  // (RPX) every tab graphic is a figure too, so "the first .rp-fig" is no longer the summary figure
  const SUMFIG = '#out .rp-fig:has(figcaption:text("Governing check of each group along Type: "))';
  assert.equal(await p.locator(SUMFIG).count(), 1, 'the Report has one summary figure (caption "Governing check of each group along Type: … (SBRF-6)")');
  const fig = await p.$eval(SUMFIG + ' svg', s => ({ texts: s.querySelectorAll('text').length, w: s.getBoundingClientRect().width })); assert.ok(fig.texts > 10 && fig.w > 300, JSON.stringify(fig)); done.push('rpt/summary figure');
  await shot('report-summary', SUMFIG);
  // phone width: the graphics fit without a horizontal page scroll
  await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(400);
  // a viewport resize must not mark a result out of date (the lazily created defaults of the Rating tab were what changed the project key of the other tabs): every calculated tab is still current
  for (const [t, nm] of [['shear', 'shear'], ['fat', 'fatigue'], ['wt', 'welds'], ['spl', 'splice'], ['rt', 'rating']]) { await p.click(`#tabBar [data-otab="${t}"]`); await p.waitForTimeout(250); assert.equal(await p.$('#out .alert.stale:not([hidden])'), null, `${t}: not out of date after the resize`); await p.waitForSelector(VIZ.has(nm) ? `#out [data-gfxb="${nm}"] .va-card svg` : gfx(nm)); }
  await p.click('#tabBar [data-otab="shear"]'); await p.waitForSelector('#out [data-gfxb="shear"] .va-card svg'); await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1), false, 'no horizontal scroll at phone width'); await shot('shear-phone', '#out [data-gfxb="shear"]');
  assert.deepEqual(errs, [], 'console errors');
  console.log(`ok  tab graphics B: ${done.length} graphics (${done.join(', ')}); wheel zoom, double-click fit, click-to-select, DXF, print; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (blocked.size) console.log('    blocked requests:', [...blocked].join(', '));
} catch (e) {
  console.log('FAIL', e.message, '\n console errors:', errs.slice(0, 5)); if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, 'FAIL.png') }); } process.exitCode = 1;
} finally { await b.close(); }
