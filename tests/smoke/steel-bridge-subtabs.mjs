#!/usr/bin/env node
// SUBT (2026-12-10, engineer's request): sub-tabs in the output tabs (apps/steel-bridge/index.html, anchor SUBT), headless Chromium
// (tests/lib.mjs openPage), display only:
//   1. every output tab with sub-tabs (window.SBDSubTabs.SUB) shows a row of its agreed sub-tabs and "All"; each sub-tab shows its own
//      elements and hides the other sub-tabs' elements; every sub-tab has at least one element; "All" shows every element (as before);
//      Drawings, Report, 3D view, Deck and Auto design have no sub-tab row;
//   2. the sub-tab of a tab is kept across a tab switch and a page reload (key sbd2.subTab);
//   3. a jump to a card in a hidden sub-tab (Element.scrollIntoView, as every in-app link does) shows that sub-tab first;
//      a § link to a worked step (href="#st-<id>") opens Worked steps, the step's topic, and brings the step into view (SBGXS, 2026-12-29);
//   4. Nomenclature: one sub-tab per module; while the search box has text, every module shows;
//   5. print: no sub-tab row, every element shown; 0 console errors.
//   node tests/smoke/steel-bridge-subtabs.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED } from './sbd-seed.mjs';

const t0 = Date.now();
const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
let { b, p, errs } = await openPage(FILE, { vw: 1600, vh: 1000, ls: { ...SBD_SEED } });
const AGREED = {
  sum: ['Verdict', 'Bridge', 'Open items'], sec: ['Section', 'Plates and dimensions', 'Effective width', 'Worked steps'], flex: ['Results', 'Graphics', 'Selected location', 'Worked steps'],
  loads: ['Dead loads', 'Distribution factors', 'Worked steps'], shear: ['Governing', 'Graphics', 'Web and shear', 'Stiffeners', 'Worked steps'],
  fat: ['Governing', 'Graphics', 'Fatigue', 'Studs', 'Worked steps'], an: ['Loads and applicability', 'Diagrams', 'Reactions and deflection', 'Station table', 'Worked steps'],
  defl: ['Result', 'Dead load and camber', 'Worked steps'], cn: ['Results', 'Selected location', 'Worked steps'], cf: ['Governing', 'Elevation', 'Checks', 'Worked steps'],
  spl: ['Splices', 'Demands and design', 'Checks', 'Worked steps'], rt: ['Governing', 'Along the girder', 'Legal and permit vehicles', 'Worked steps'],
  wt: ['Governing', 'Graphics', 'Welds by location', 'Worked steps'], cost: ['Summary', 'Girder steel', 'Other items', 'Quantities and prices', 'Scope and assumptions'] };
const bar = async () => { await p.waitForFunction(() => document.querySelectorAll('#out .subTabs button').length >= 2, null, { timeout: 60000 });   // a redraw puts the row back on the next frame
  return p.$$eval('#out .subTabs button', bs => bs.map(x => x.textContent)); };
const open = async t => { await p.click(`#tabBar [data-otab="${t}"]`);
  await p.waitForFunction(t => { const B = document.querySelector('#out .subTabs'); if (!B) return false; const n = B.parentNode.children.length; return n >= 3 && !document.querySelector('#out .stale-running'); }, t, { timeout: 240000 });
  await p.waitForTimeout(800); };
// each claimed element of the bar's container: its sub-tab (data-g) and whether shown
const vis = async () => { await p.waitForSelector('#out .subTabs', { state: 'attached', timeout: 60000 }); return p.evaluate(() => { const B = document.querySelector('#out .subTabs'), S = window.SBDSubTabs; return [...B.parentNode.children].filter(c => c !== B).map(c => ({ shown: getComputedStyle(c).display !== 'none', off: c.classList.contains('subOff') })); }); };
const click = async lb => { await p.click(`#out .subTabs button[data-subt="${lb}"]`); await p.waitForTimeout(150); };
try {
  for (const [t, labels] of Object.entries(AGREED)) {
    await open(t);
    assert.deepEqual(await bar(), [...labels, 'All'], t + ': the agreed sub-tabs');
    const n = (await vis()).length; 
    for (const lb of labels) { await click(lb); const v = await vis(); const on = v.filter(x => x.shown).length;
      assert.ok(v.some(x => x.shown), `${t} / ${lb}: something shown`); 
      assert.equal(await p.$eval('#out .subTabs button.on', x => x.textContent), lb); }
    // every sub-tab claims at least one element: hidden elements under one sub-tab are shown under another
    const per = []; for (const lb of labels) { await click(lb); per.push((await vis()).map(x => x.shown)); }
    const always = per[0].map((_, i) => per.every(q => q[i])), own = per.map(q => q.filter((s, i) => s && !always[i]).length);
    own.forEach((k, i) => assert.ok(k > 0, `${t} / ${labels[i]}: has its own elements`));
    await click('All'); assert.ok((await vis()).every(x => !x.off), t + ': All hides nothing');
    console.log(`  ok   ${t}: ${labels.join(' · ')} · All (${n} elements; own ${own.join('/')})`);
  }
  for (const t of ['dwg', 'rpt', 'dk', 'ad']) { await p.click(`#tabBar [data-otab="${t}"]`); await p.waitForTimeout(1500); assert.equal(await p.$$eval('#out .subTabs', x => x.length), 0, t + ': no sub-tabs'); }
  console.log('  ok   Drawings, Report, Deck, Auto design: no sub-tab row');

  // kept: Flexure on Graphics, Shear on Stiffeners; a tab switch and a reload
  await open('flex'); await click('Graphics'); await open('shear'); await click('Stiffeners'); await open('flex');
  assert.equal(await p.$eval('#out .subTabs button.on', x => x.textContent), 'Graphics');
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('sbd2.subTab'))); assert.equal(st.flex, 'Graphics'); assert.equal(st.shear, 'Stiffeners');
  await p.reload(); await open('shear'); assert.equal(await p.$eval('#out .subTabs button.on', x => x.textContent), 'Stiffeners');
  console.log('  ok   the sub-tab of each tab kept across a tab switch and a reload (sbd2.subTab)');

  // a jump into a hidden sub-tab shows it
  const r = await p.evaluate(() => { const h = [...document.querySelectorAll('#out section.sec > .secHead')].find(x => /^Worked steps/.test(x.textContent.trim())); const s = h.parentNode;
    const was = s.classList.contains('subOff'); s.scrollIntoView(); return { was, now: s.classList.contains('subOff'), on: document.querySelector('#out .subTabs button.on').textContent }; });
  assert.deepEqual(r, { was: true, now: false, on: 'Worked steps' });
  console.log('  ok   a link to the worked steps (hidden under Stiffeners) switches to Worked steps');

  // SBGXS (2026-12-29): the first § link of each tab with its step on Worked steps: that sub-tab, the step's topic open, the step in view under the tab bar
  for (const [t, lb] of [['sec', 'Section'], ['loads', 'Dead loads'], ['fat', 'Governing'], ['defl', 'Result'], ['cf', 'Governing'], ['an', 'Loads and applicability']]) {
    await open(t); await click(lb); const q = await p.evaluate(async () => { const a = [...document.querySelectorAll('#out a[href^="#st-"]')].find(x => x.offsetParent), id = a.getAttribute('href').slice(1); a.click(); await new Promise(z => setTimeout(z, 700));
      const e = document.getElementById(id), r = e.getBoundingClientRect(), d = e.closest('details'); return { id, on: document.querySelector('#out .subTabs button.on').textContent, open: !d || d.open, top: r.top, bar: document.getElementById('tabBar').getBoundingClientRect().bottom, vh: innerHeight }; });
    assert.ok(q.on === 'Worked steps' && q.open && q.top >= q.bar - 1 && q.top < q.vh, `${t}: ${JSON.stringify(q)}`); }
  console.log('  ok   a § link opens its worked step on six tabs (Section properties, Loads, Fatigue, Deflection, Cross-frames, Analysis)');

  // Nomenclature: one per module; search shows every module
  await open('nm'); const nb = await bar(); assert.ok(nb.length >= 10 && nb[nb.length - 1] === 'All' && nb.includes('Flexure') && nb.includes('Rating'), JSON.stringify(nb));
  await click('Flexure'); let v = await vis(); assert.equal(v.filter(x => x.shown).length, 1, 'one module shown');
  await p.fill('#nm_q', 'web'); await p.waitForTimeout(500); v = await vis(); assert.ok(v.filter(x => x.shown).length > 1, 'search: every module');
  assert.equal(await p.$eval('#out .subTabs button.on', x => x.textContent), 'All');
  await click('Rating'); assert.equal(await p.$eval('#nm_q', x => x.value), '', 'a module button clears the search'); v = await vis(); assert.equal(v.filter(x => x.shown).length, 1);
  console.log(`  ok   Nomenclature: ${nb.length - 1} module sub-tabs; a search shows every module; a module button clears the search`);

  // print: no row, everything shown
  await open('flex'); await click('Results'); await p.emulateMedia({ media: 'print' });
  assert.equal(await p.$eval('#out .subTabs', x => getComputedStyle(x).display), 'none'); assert.ok((await p.$$eval('#out .subOff', xs => xs.map(x => getComputedStyle(x).display))).every(d => d !== 'none'), 'print shows every sub-tab');
  await p.emulateMedia({ media: 'screen' });
  console.log('  ok   print: no sub-tab row, every sub-tab printed');
  assert.deepEqual(errs, [], 'console errors: ' + errs.join('\n'));
  console.log(`steel-bridge-subtabs: all passed, 0 console errors (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
} finally { await b.close(); }
