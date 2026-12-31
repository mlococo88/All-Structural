#!/usr/bin/env node
// Pile Designer (apps/pile-designer), PDLY (2026-12-31): the page frame, as the Steel Bridge app's. Display only.
//   1. slim header (title, code line, no status), one status: the check summary column (verdict, max D/C, governing link, counts), the same
//      governing check on the Summary tab; the strip with the module chips is gone; the footer bar;
//   2. the notes from opening an old project on one line, opened by a click, dismissed;
//   3. the inputs and the outputs scroll on their own, the page does not; another output tab opens at its top; a check summary line shows its module;
//   4. the grab bar (shared/splitter.js): keyboard, drag, kept in pd_splitRatio_v1, double-click resets;
//   5. the pile type choice in the Pile tab; label and input side by side;
//   6. 390 px wide: the page scrolls as one, the verdict shown; an input error withholds the results.
//   node tests/smoke/pile-layout.mjs
import assert from 'assert/strict';
import { openPile } from './pile-group-uplift.mjs';
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const OLD = { pileType: 'micropile', pdaRev: 1, STL: 86 }, sleep = (p, t = 400) => p.waitForTimeout(t);

const o = await openPile(OLD), p = o.p;
try {
  const top = await p.evaluate(() => ({ h: document.querySelector('.pd-hdr').getBoundingClientRect().height, h1: document.querySelector('.pd-h1').textContent, by: document.querySelector('.pd-byline').textContent,
    strip: !!document.querySelector('.check-index, .pd-overall, .pd-stats'), foot: document.querySelector('.pd-foot').textContent }));
  assert.equal(top.h1, 'Pile Designer'); assert.match(top.by, /^Drilled micropile · AASHTO LRFD 10th Ed\. \(2024\) · FHWA NHI-05-039$/); assert.equal(top.strip, false); assert.ok(top.h < 100, 'header ' + top.h);
  assert.match(top.foot, /units: kip, ft, in, ksi.*independent verification by a licensed engineer required/); ok(`header ${Math.round(top.h)} px: title and code line, no second status; footer bar`);
  const sm = await p.evaluate(() => { const c = document.getElementById('pdDashCol'), q = s => (c.querySelector(s) || {}).textContent || '';
    return { cnt: [...c.querySelectorAll('.pdsp-cnt')].map(x => x.textContent), verd: q('.pdsp-verd'), gov: q('.pdsp-gov'), ng: c.querySelectorAll('.pdsp-chip.is-ng').length, okk: c.querySelectorAll('.pdsp-chip.is-ok').length,
      sum: [...document.querySelectorAll('.main-col [data-otab="summary"]')].map(x => x.textContent).join(' ') }; });
  assert.ok(sm.ng > 0); assert.ok(sm.cnt.includes(sm.ng + ' FAIL') && sm.cnt.includes(sm.okk + ' PASS'), JSON.stringify(sm.cnt)); assert.match(sm.verd, /^FAIL · max D\/C \d+\.\d\d$/);
  const g = sm.gov.replace(/^Governing: /, '').replace(/: D\/C .*$/, ''); assert.ok(sm.sum.includes('governs: ' + g), 'Summary tab: ' + g); ok(`one status: ${sm.verd}, ${sm.cnt.join(' / ')}, governing "${g}" on both`);

  const notes = () => p.evaluate(() => { const d = document.querySelector('[data-pdnotes="load"]'); return d ? { h: Math.round(d.getBoundingClientRect().height), open: d.open, li: d.querySelectorAll('li').length } : null; });
  let nt = await notes(); assert.ok(nt && !nt.open && nt.h < 30 && nt.li > 3, JSON.stringify(nt)); await p.click('[data-pdnotes="load"] > summary'); await sleep(p, 150); const n2 = await notes(); assert.ok(n2.open && n2.h > 80);
  await p.click('.pd-noteRow > button'); await sleep(p); assert.equal(await notes(), null); ok(`${nt.li} notes from opening the project: one line, opened by a click, dismissed`);

  await o.tab('struct'); await p.click('.out-tools button:text-is("Expand all")'); await sleep(p, 900);
  const sc = () => p.evaluate(() => { const m = document.querySelector('.main-col'), r = document.querySelector('aside.input-rail'); return { m: Math.round(m.scrollTop), over: m.scrollHeight > m.clientHeight + 100, r: Math.round(r.scrollTop), win: window.scrollY, doc: document.documentElement.scrollHeight <= window.innerHeight + 1 }; });
  await p.evaluate(() => { document.querySelector('.main-col').scrollTop = 900; }); let a = await sc(); assert.ok(a.over && a.m === 900 && a.r === 0 && a.win === 0 && a.doc, JSON.stringify(a));
  await p.click('#otab-geo'); await sleep(p); a = await sc(); assert.equal(a.m, 0); ok('the outputs scroll on their own, the page does not; another tab opens at its top');
  await p.evaluate(() => [...document.querySelectorAll('#pdDash .pdsp-chip')].find(x => /^Combined \(casing\)/.test(x.textContent)).click()); await sleep(p, 1300);
  const j = await p.evaluate(() => { const s = document.getElementById('module-05').getBoundingClientRect(), t = document.querySelector('.out-subs').getBoundingClientRect(); return { tab: document.querySelector('.main-col').getAttribute('data-otab-active'), d: s.top - t.bottom, open: !!document.getElementById('module-body-05') }; });
  assert.equal(j.tab, 'struct'); assert.ok(j.open && j.d >= -1 && j.d < 40, JSON.stringify(j)); ok('a check summary line opens its module, right below the tabs');

  const wid = () => p.evaluate(() => ({ i: Math.round(document.querySelector('aside.input-rail').getBoundingClientRect().width), o: Math.round(document.querySelector('.main-col').getBoundingClientRect().width), k: localStorage.getItem('pd_splitRatio_v1') }));
  const w0 = await wid(); assert.equal(w0.k, null); await p.focus('.pd-split'); await p.keyboard.press('Shift+ArrowRight'); await sleep(p, 200); const w1 = await wid(); assert.equal(w1.i, w0.i + 64); assert.ok(+w1.k > 0);
  const bx = await (await p.$('.pd-split')).boundingBox(); await p.mouse.move(bx.x + 3, 500); await p.mouse.down(); await p.mouse.move(bx.x - 57, 500, { steps: 4 }); await p.mouse.up(); await sleep(p, 200);
  const w2 = await wid(); assert.ok(Math.abs(w2.i - (w1.i - 60)) <= 1, JSON.stringify([w1, w2])); await p.keyboard.press('Home'); await sleep(p, 200); assert.equal((await wid()).i, 320);
  await p.keyboard.press('End'); await sleep(p, 200); assert.ok((await wid()).o >= 459); await p.dblclick('.pd-split'); await sleep(p, 200); const w3 = await wid(); assert.equal(w3.i, w0.i); assert.equal(w3.k, null);
  ok(`grab bar: ${w0.i} px, +64 by key, -60 by drag, 320 px and 460 px limits, reset`);

  await p.evaluate(() => [...document.querySelectorAll('.rail-tab')].find(x => x.textContent === 'Pile').click()); await sleep(p, 200);
  const f = await p.evaluate(() => { const l = [...document.querySelectorAll('aside.input-rail .pd-f')].find(x => /^Cased length/.test(x.textContent)), a = l.querySelector('.pd-f-l').getBoundingClientRect(), i = l.querySelector('input').getBoundingClientRect(); return { side: a.right <= i.left + 1, h: l.getBoundingClientRect().height, types: [...document.querySelectorAll('#pdTypeCard button')].map(b => b.getAttribute('aria-pressed') + ' ' + b.textContent) }; });
  assert.ok(f.side && f.h < 50, JSON.stringify(f)); assert.deepEqual(f.types, ['true Drilled Micropile / CFST', 'false Driven Steel H-Pile', 'false Integral Abutment (MassDOT)']);
  await p.click('#pdTypeCard button:text-is("Driven Steel H-Pile")'); await sleep(p, 1200); assert.match(await p.textContent('.pd-byline'), /^Driven steel H-pile · .*FHWA-NHI-16-009$/); await p.click('#pdTypeCard button:text-is("Drilled Micropile / CFST")'); await sleep(p, 1200);
  ok('pile type in the Pile tab; label left, input right');

  await p.setViewportSize({ width: 390, height: 844 }); await sleep(p, 600);
  const ph = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(); return { page: document.documentElement.scrollHeight > 1500, side: document.documentElement.scrollWidth <= 390, v: q('.pdsp-verd').height > 0, list: q('#pdDash').height, st: getComputedStyle(document.querySelector('.main-col')).overflowY }; });
  assert.ok(ph.page && ph.side && ph.v && ph.list === 0 && ph.st === 'visible', JSON.stringify(ph)); ok('390 px: the page scrolls as one, no sideways scroll, the verdict shown');
  await p.setViewportSize({ width: 1500, height: 1000 });
  await p.fill('aside.input-rail .pd-f:has-text("Cased length") input', '-3'); await sleep(p, 900);
  assert.match(await p.textContent('#pdDashCol'), /INPUT ERROR results withheld/); assert.ok(await p.$('#pdNegBlock')); assert.equal(await p.$('.pdsp-chip'), null); ok('an input error: results withheld, said in the same place');
  assert.deepEqual(o.errs.filter(e => !/attribute (r|width|height)/.test(e)), []); console.log(`${n} checks passed`);
} finally { await o.b.close(); }
