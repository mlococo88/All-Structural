#!/usr/bin/env node
// SHNAV (2026-12-25, engineer: the Steel Bridge app's previous / next sheet arrows, "add those to all the other apps that have the drawings"): the shared
// viewer's nav option (shared/dxf.js) in every tool with a Drawings tab, headless Chromium, display only. For each tool:
//   1. first sheet: the preview's buttons read +, −, Fit, ▲ (disabled), ▼; the ▼ title names sheet 2.
//   2. ▼ shows sheet 2, ▲ sheet 1 again (the Sheet list follows); ▼ stays under the pointer, the page does not scroll.
//   3. last sheet (picked in the list): ▼ disabled, ▲ enabled. Enter on ▼ from the keyboard keeps the focus on ▼.
//   4. at 390 px the buttons lie inside the preview. 0 console errors.
// The Steel Bridge app has its own smoke (steel-bridge-drawings-nav.mjs).
//   node tests/smoke/drawings-nav.mjs [--tool bpad,bgeo,...] [--shots <dir>]
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

const arg = k => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : null; }, SHOTS = arg('shots');
const TOOLS = {   // file, the click or code that opens the Drawings tab, the Sheet list
  bpad: ['BasePlateAnchorDesigner.html', p => p.evaluate(() => { S.ui.tab = 'tabDrawings'; buildTabs(); }), '#bpdwSheet'],
  bgeo: ['Bridge Geometry.html', p => p.click('.tabbtn[data-tab="drawings"]'), '#bgdwSheet'],
  bsl: ['Bridge Substructure Loading.html', p => p.click('#tab-bar .tab-btn[data-tab="drawings"]'), '#sldwSheet'],
  cbc: ['Concrete Beam Capacity.html', p => p.evaluate(() => { S.ui.tab = 'tabDrawings'; refresh(); }), '#cbdwSheet', { hash: '#capacity', frame: true }],
  lightpole: ['Light Pole and Sign Post.html', p => p.evaluate(() => { const b = [...document.querySelectorAll('button,[role=tab],a,div')].find(x => x.textContent.trim() === 'Drawings' && x.offsetParent); b.click(); }), '#lpdSheet'],
  retwall: ['Retaining Wall Designer.html', p => p.click('.tab-btn[data-tab="drawings"]'), '#rwdwSheet'],
  spc: ['Section Property Calculator.html', p => p.click('#tab_dwg'), '#spdwSheet'],
  spreadfooting: ['Spread Footing.html', p => p.click('#tabbar button[data-tab="tab-drawings"]'), '#sfdwSheet'],
  abutment: ['abutment_calculator.html', async p => { await p.waitForFunction(() => window.LAST_R, null, { timeout: 60000 }); await p.click('#tabbar .tab[data-tab="tab-dwg"]'); }, '#abdwSheet'],
  crane: ['apps/crane-pick/index.html', p => p.click('#tabBar [data-otab=dwg]'), '#dwg_sheet', { ls: { 'crane.ui': '{"base":"none","itab":"cranes","dwg":{"aerial":false}}' } }],
  psbridge: ['apps/ps-bridge/index.html', async p => { await p.waitForSelector('#tabBar [data-otab]', { timeout: 90000 }); await p.click('#tabBar [data-otab="dwg"]'); }, '#dwg_sheet'],
};
const list = (arg('tool') || Object.keys(TOOLS).join(',')).split(','); let failed = 0;

async function one(k) {
  const [file, open, sel, o = {}] = TOOLS[k], out = [], ok = (c, m) => { out.push((c ? '  ok   ' : '  FAIL ') + k + ': ' + m); if (!c) failed++; };
  const { b, p, errs } = await openPage(path.join(REPO, file), { vw: 1400, vh: 1000, hash: o.hash || '', ls: o.ls });
  try {
let f = p; if (o.frame) { f = await (await p.waitForSelector('#suite-frame-capacity')).contentFrame(); await f.waitForFunction(() => typeof computeAll === 'function' && typeof CC !== 'undefined' && CC, null, { timeout: 60000 }); }
    await open(f); await f.waitForSelector('[data-dnav="1"]', { timeout: 120000 }); await p.waitForTimeout(300);
    const st = () => f.evaluate(s => { const e = document.querySelector(s), B = [...document.querySelectorAll('.sdx-btns')].find(x => x.querySelector('[data-dnav]')), q = d => B.querySelector(`[data-dnav="${d}"]`), r = q(1).getBoundingClientRect();
      return { v: e.value, ids: [...e.options].map(x => x.value), names: [...e.options].map(x => x.textContent.trim()), btns: [...B.querySelectorAll('button')].map(x => x.textContent + (x.disabled ? '(off)' : '')), title: q(1).title, at: [Math.round(r.x), Math.round(r.y)], y: Math.round(scrollY), focus: document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.dnav : null }; }, sel);
    const press = async d => { await f.click(`[data-dnav="${d}"]`); await p.waitForTimeout(500); };
    await f.evaluate(s => { const e = document.querySelector(s); if (e.selectedIndex !== 0) { e.selectedIndex = 0; e.dispatchEvent(new Event('change', { bubbles: true })); } }, sel); await p.waitForTimeout(300);
    let s = await st(); const ids = s.ids;
    ok(ids.length > 1 && s.v === ids[0] && s.btns.join() === '+,−,Fit,▲(off),▼' && s.title === 'Next sheet: ' + s.names[1], `sheet 1 of ${ids.length}: +, −, Fit, ▲ (disabled), ▼; "${s.title}"` + (s.btns.join() === '+,−,Fit,▲(off),▼' ? '' : ' ' + s.btns));
    await f.locator('[data-dnav="1"]').scrollIntoViewIfNeeded(); const a0 = await st(); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, k + '.png') });
    await press(1); s = await st(); ok(s.v === ids[1], '▼ shows sheet 2'); ok(s.at.every((v, i) => Math.abs(v - a0.at[i]) <= 2) && Math.abs(s.y - a0.y) <= 2, `▼ stays under the pointer (${a0.at} → ${s.at}, page at ${a0.y} → ${s.y})`);
    await press(-1); s = await st(); ok(s.v === ids[0] && s.btns.join() === '+,−,Fit,▲(off),▼', '▲ back to sheet 1');
    await f.focus('[data-dnav="1"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(500); s = await st(); ok(s.v === ids[1] && s.focus === (ids.length > 2 ? '1' : null) || ids.length === 2, 'Enter on ▼: sheet 2, the focus stays on ▼');
    await f.selectOption(sel, ids[ids.length - 1]); await p.waitForTimeout(500); s = await st(); ok(s.btns.join() === '+,−,Fit,▲,▼(off)', 'last sheet: ▼ disabled, ▲ enabled');
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(400);
    const w = await f.evaluate(() => { const B = [...document.querySelectorAll('.sdx-btns')].find(x => x.querySelector('[data-dnav]')), r = B.getBoundingClientRect(), v = B.parentElement.getBoundingClientRect(); return [r.left - v.left, v.right - r.right, r.width]; }); ok(w[2] === 0 || w[0] >= 0 && w[1] >= 0, `390 px: the buttons lie inside the preview (${w.map(x => x.toFixed(0))})`);
    ok(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
  } catch (e) { ok(false, String(e.message || e).split('\n')[0]); } finally { await b.close(); }
  console.log(out.join('\n'));
}
const q = list.slice(); await Promise.all([1, 2, 3].map(async () => { while (q.length) await one(q.shift()); }));
console.log(failed ? `${failed} FAILED` : 'ALL PASS'); process.exit(failed ? 1 : 0);
