#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), PCINE-BOX (2026-12-22): the PCI Northeast box deck beams (PCINER-25-DB sheet DB 04) and spread box deck
// beams (DB 05) on the pages. Headless Chromium, file://. Two made-up bridges, 5 beams, one 60 ft span, no topping, straight strands:
//   A: PCINE BDB48-30 at 5'-3" (15½ in joints); B: PCINE SBDB48-30 at 7'-0" (38 in joints, 8½ in deep).
//   1. the picker has both groups (28 beams each), before Custom;
//   2. A: the "6½ in top flange" option on the Girders & strands tab: off, A = 832 in²; on, 760.0 in² with its steps (sec.g.tA, tyb, tI); the note;
//   3. A: the DB 06 card; B: the type (b) / (c) card with the note #pcineDfNote, no DB 06 card, the joint card (323.0 in²);
//   4. every output tab, the drawings and the Report of both: no "NaN", "undefined" or KaTeX error; 0 console errors. SHOT=<dir> saves ps-pcbox-*.png.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html'), SHOT = process.env.SHOT;
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1500, vh: 1100 });
const otab = t => p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t);
const itab = t => p.evaluate(t => document.querySelector(`#inTabs [data-itab="${t}"]`).click(), t);
const until = async (f, ms, w) => { const t0 = Date.now(); for (;;) { if (await f()) return; if (Date.now() - t0 > ms) throw new Error('timeout: ' + w); await new Promise(r => setTimeout(r, 100)); } };
const shot = async (nm, sel) => { if (!SHOT) return; if (sel) await p.evaluate(q => { const e = document.querySelector(q); if (e) { for (let d = e.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true; e.scrollIntoView({ block: 'center' }); } }, sel); await p.screenshot({ path: path.join(SHOT, `ps-pcbox-${nm}.png`) }); };
const load = async (name, S, t65) => {
  await p.evaluate(([name, S, t65]) => { localStorage.clear(); const P = PSBModel.newProject(); P.project.name = 'PCINE box smoke (made-up bridge)';
    P.base.girder = name; P.base.ts = 0; P.base.harp.n = 0; P.base.rows = [{ n: 20, y: 2.5, nd: 0, dbnd: 0 }]; if (t65) P.base.pcjT65 = true;
    P.xs.bays = [S, S, S, S]; P.spans.lengths = [60]; P.types = PSBBridge.newTypes(P); PSBBridge.syncSpans(P); P.design = { g: 2, s: 1 };
    localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); }, [name, S, t65]);
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); };
const text = () => p.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('script,style').forEach(e => e.remove()); return c.textContent; });
/* sweep(tag): every output tab in turn */
const sweep = async tag => {
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#tabBar [data-otab]')].map(e => e.dataset.otab)), bad = [];
  for (const t of tabs) { await otab(t); await p.waitForTimeout(t === 'rpt' || t === 'dwg' ? 1200 : 150);
    const q = await p.evaluate(() => { const c = document.body.cloneNode(true); c.querySelectorAll('script,style,annotation').forEach(e => e.remove()); const s = c.textContent, i = s.search(/\bNaN\b|\bundefined\b|\[object Object\]/); return { bad: i >= 0 ? s.slice(Math.max(0, i - 60), i + 40) : '', kt: document.querySelectorAll('.katex-error').length }; });
    if (q.bad || q.kt) bad.push(`${t}: ${q.bad || q.kt + ' KaTeX errors'}`); }
  assert.deepEqual(bad, [], tag); ok(`${tag}: ${tabs.length} output tabs, no NaN, undefined or KaTeX error`); };
try {
  await p.waitForSelector('#tabBar [data-otab]');
  // A: the box deck beam
  await load('PCINE BDB48-30', 5.25, false); await itab('gird');
  await until(() => p.evaluate(() => !!document.getElementById('secPcineNote')), 30000, 'the note');
  const gr = await p.evaluate(() => { const o = [...document.querySelectorAll('optgroup')].filter(o => /^PCI Northeast — (spread )?box deck beams/.test(o.label)), gl = [...o[0].closest('select').querySelectorAll('optgroup')].map(x => x.label); return { l: o.map(x => [x.label, x.querySelectorAll('option').length]), last: gl.slice(-3) }; });
  assert.deepEqual(gr.l, [['PCI Northeast — box deck beams (PCINER-25-DB sheet DB 04)', 28], ['PCI Northeast — spread box deck beams (PCINER-25-DB sheet DB 05)', 28]]); assert.equal(gr.last[2], 'Custom');
  ok('the picker: the box and spread box deck beams, 28 each, before Custom');
  const has = await p.evaluate(() => !!document.querySelector('[data-path="base.pcjT65"]')); assert.ok(has, 'the 6½ in option');
  await shot('girders', '#secPcineNote');
  await otab('sec'); await until(async () => /832/.test(await text()), 30000, 'A 832'); assert.equal(await p.locator('[id="st-sec.g.tA"]').count(), 0, 'no thin-flange step when off');
  await otab('lds'); await until(() => p.evaluate(() => !!document.getElementById('pciDfCard') && !!document.getElementById('pcjCard')), 30000, 'the DB 06 card'); await shot('loads-box', '#pciDfCard');
  ok('A: the DB 06 card and the closure-joint card');
  await sweep('A, PCINE BDB48-30');
  await load('PCINE BDB48-30', 5.25, true); await otab('sec'); await until(() => p.evaluate(() => !!document.getElementById('st-sec.g.tA') && !!document.getElementById('st-sec.g.tI')), 30000, 'the 6½ in steps');
  assert.match(await text(), /760/); await shot('sec-t65', '[id="st-sec.g.tA"]'); ok('A with the 6½ in top flange: A 760 in², worked (sec.g.tA, tyb, tI)');
  // the strand editor draws, and its note gives this beam's own limit from the void (1 in)
  await itab('gird'); await p.click('#gSubs [data-gsub="str"]'); await until(() => p.evaluate(() => !!document.querySelector('#strandEditHost svg')), 30000, 'the strand editor');
  assert.match(await p.textContent('#strandEditHost'), /2 in from its edges, 1 in from a void/); assert.match(await p.textContent('#rowsFitNote'), /at least 1 in from the void/); ok('the strand editor: drawn, 1 in from the void');
  // B: the spread box deck beam
  await load('PCINE SBDB48-30', 7, false); await otab('lds'); await until(() => p.evaluate(() => !!document.getElementById('pcineDfNote')), 30000, 'the note');
  const lb = await p.evaluate(() => ({ df: !!document.getElementById('pciDfCard'), pj: (document.getElementById('pcjCard') || {}).textContent || '', t: document.getElementById('pcineDfNote').textContent, all: document.body.textContent }));
  assert.ok(!lb.df); assert.match(lb.pj, /323\.0 in²/); assert.match(lb.all, /the 8½ in flange and the closure concrete as the deck/); await shot('loads-spread', '#pcineDfNote'); await shot('joint-spread', '#pcjCard');
  ok('B: type (b) / (c), the note and the joint card (323.0 in²); no DB 06 card');
  await sweep('B, PCINE SBDB48-30');
  assert.deepEqual(errs, []); ok('0 console errors');
  console.log(`\n${n} passed`);
} catch (e) { console.error('  FAIL', e.message, errs.slice(0, 3)); process.exitCode = 1; } finally { await b.close(); }
