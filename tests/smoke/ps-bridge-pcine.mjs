#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), PCINE-SDB (2026-12-10, engineer's request): the PCI Northeast solid deck beams (PCINER-25-DB
// sheet DB 03) in the girder picker and on the tabs. Headless Chromium, file://. Made-up bridge: 5 PCINE SDB48-15 beams at 5'-1" (13½ in
// closure joints, PCINE-SDB-2), one 35 ft span, no topping, 10 straight strands at 2½ in:
//   1. the girder picker has the group "PCI Northeast — solid deck beams (PCINER-25-DB sheet DB 03)" with the 16 beams, before the box deck beams (PCINE-BOX);
//   2. Girders & strands: the note #secPcineNote (grinding allowance, DB 06 distribution, Auto design) with its tab links;
//   3. Section properties: the source line and the note (sheet DB 03, interior beam, the rectangle drawn); A 700 in², I 13,292 in⁴ shown;
//   4. Loads & LLDF (PCINE-SDB-2): the DB 06 card #pciDfCard (notes #pciDfNote, #pcineDfNote) and the closure-joint card #pcjCard (DC1, the
//      5.12.2.1 bars, #5 at 6 in OK); the Loads tab's PCI Northeast closure joints card (#4 at 12 in: NOT OK shown, then back);
//   5. the Report's assumptions carry the note and the closure-joint / DB 06 / bar notes; the ld.pc steps in the Report; 0 console errors; psb2.* keys only. SHOT=<dir> saves ps-pcine-*.png.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html'), SHOT = process.env.SHOT;
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1500, vh: 1100 });
const otab = t => p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t);
const itab = t => p.evaluate(t => document.querySelector(`#inTabs [data-itab="${t}"]`).click(), t);
const until = async (f, ms, w) => { const t0 = Date.now(); for (;;) { if (await f()) return; if (Date.now() - t0 > ms) throw new Error('timeout: ' + w); await new Promise(r => setTimeout(r, 200)); } };
const reload = async () => { await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(400); };
const shot = async nm => { if (SHOT) await p.screenshot({ path: path.join(SHOT, `ps-pcine-${nm}.png`) }); };
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await p.evaluate(() => { localStorage.clear(); const P = PSBModel.newProject(); P.project.name = 'PCINE smoke (made-up bridge)';
    P.base.girder = 'PCINE SDB48-15'; P.base.ts = 0; P.base.harp.n = 0; P.base.rows = [{ n: 10, y: 2.5, nd: 0, dbnd: 0 }];
    P.xs.bays = [61 / 12, 61 / 12, 61 / 12, 61 / 12]; P.spans.lengths = [35];
    P.types = PSBBridge.newTypes(P); PSBBridge.syncSpans(P); P.design = { g: 2, s: 1 };
    localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); });
  await reload();
  // 1. the picker
  await itab('gird'); await p.waitForTimeout(500);
  const pk = await p.evaluate(() => { const og = [...document.querySelectorAll('optgroup')].find(o => /^PCI Northeast — solid deck beams/.test(o.label));
    const sel = og ? og.closest('select') : null, gl = sel ? [...sel.querySelectorAll('optgroup')].map(o => o.label) : [];
    return { label: og && og.label, opts: og ? [...og.querySelectorAll('option')].map(o => o.value) : [], next: gl[gl.indexOf(og && og.label) + 1] || '', prev: gl[gl.indexOf(og && og.label) - 1] || '' }; });
  assert.equal(pk.label, 'PCI Northeast — solid deck beams (PCINER-25-DB sheet DB 03)');
  assert.deepEqual(pk.opts, ['48', '44', '40', '36'].flatMap(s => [12, 15, 18, 21].map(h => `PCINE SDB${s}-${h}`)));
  assert.equal(pk.next, 'PCI Northeast — box deck beams (PCINER-25-DB sheet DB 04)');   // PCINE-BOX
  assert.match(pk.prev, /^MassDOT — deck beams/);
  ok(`the girder picker: "${pk.label}", ${pk.opts.length} beams, after the MassDOT deck beams, before the box deck beams`);
  // 2. Girders & strands: the note
  await until(() => p.evaluate(() => !!document.getElementById('secPcineNote')), 60000, 'the PCINE note on the Girders & strands tab');
  const gn = await p.evaluate(() => { const e = document.getElementById('secPcineNote'); return { t: e.textContent, links: [...e.querySelectorAll('a[data-gotab]')].map(a => a.dataset.gotab) }; });
  assert.match(gn.t, /Grinding allowance/); assert.match(gn.t, /sheet DB 06/); assert.match(gn.t, /Auto design searches the PCI Northeast beams of the same kind only/); assert.deepEqual(gn.links, ['lds', 'sec']);
  await shot('girders');
  ok('Girders & strands: the PCINE note (grinding allowance, the guide\'s distribution, Auto design), linked to Loads & LLDF and Section properties');
  // 3. Section properties
  await otab('sec'); await until(() => p.evaluate(() => /PCINE SDB48-15: A, I and y/.test(document.body.textContent)), 60000, 'the Section properties note');
  const st = await p.evaluate(() => { const t = document.body.textContent; return { src: /PCI Northeast SDB48-15: A, I, yb from Northeast Deck Beam Guide Details PCINER-25-DB, sheet DB 03/.test(t),
    note: /sheet DB 03 \(issue date 12\/15\/2025\), SDB48-15, interior beam/.test(t) && /47\.50 × 15 in rectangle/.test(t), A: /700/.test(t), I: /13,292|13292/.test(t) }; });
  assert.ok(st.src && st.note && st.A && st.I, JSON.stringify(st));
  await shot('section');
  ok('Section properties: the source line (PCINER-25-DB sheet DB 03) and the note (interior beam, the rectangle drawn); A and I shown');
  // 4. Loads & LLDF
  await otab('lds'); await until(() => p.evaluate(() => !!document.getElementById('pcineDfNote')), 60000, 'the Loads & LLDF note');
  const ld = await p.evaluate(() => ({ t: document.getElementById('pcineDfNote').textContent, df: (document.getElementById('pciDfCard') || {}).textContent || '',
    pj: (document.getElementById('pcjCard') || {}).textContent || '', bad: !!document.getElementById('pcjBad'), dl: document.body.textContent.includes('includes the PCI Northeast closure joints') }));
  assert.match(ld.t, /Art\. 4\.6\.2\.3/); assert.match(ld.t, /interior g = 12 S \/ E/);
  assert.match(ld.df, /PCI sheet DB 06/); assert.match(ld.df, /AASHTO type \(g\) equations \(not used; for comparison\)/);
  assert.match(ld.pj, /13\.50 in/); assert.match(ld.pj, /213\.6 in²/); assert.match(ld.pj, /#5 at 6\.0 in/); assert.match(ld.pj, /OK/); assert.ok(!ld.bad && ld.dl, JSON.stringify(ld).slice(0, 300));
  await shot('loads');
  ok('Loads & LLDF: the DB 06 card, the closure-joint card (J 13.50 in, A_j 213.6 in², #5 at 6 in OK) and the DC1 row note');
  // 4b. the Loads tab inputs: #4 at 12 in is NOT OK on the Loads & LLDF tab
  await itab('loads'); await until(() => p.evaluate(() => !!document.querySelector('[data-path="base.loads.pcjBar"]')), 60000, 'the closure joints card');
  await p.evaluate(() => { const set = (k, v) => { const e = document.querySelector(`[data-path="base.loads.${k}"]`); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }; set('pcjBar', '4'); set('pcjS', '12'); });
  await otab('lds'); await until(() => p.evaluate(() => !!document.getElementById('pcjBad')), 60000, 'NOT OK with #4 at 12 in');
  await itab('loads'); await p.evaluate(() => { const set = (k, v) => { const e = document.querySelector(`[data-path="base.loads.${k}"]`); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }; set('pcjBar', ''); set('pcjS', ''); });
  await otab('lds'); await until(() => p.evaluate(() => !!document.getElementById('pcjCard') && !document.getElementById('pcjBad')), 60000, 'OK again');
  ok('Loads tab: the PCI Northeast closure joints card; #4 at 12 in shows NOT OK, blank goes back to #5 at 6 in');
  // 5. the Report
  await otab('rpt'); await p.waitForSelector('.rp-doc .rp-step', { timeout: 180000 }); await p.waitForTimeout(500);
  const rp = await p.evaluate(() => document.querySelector('.rp-doc').textContent);
  assert.ok(/PCINE SDB48-15: Grinding allowance/.test(rp) && /sheet DB 06/.test(rp), 'the Report assumptions');
  assert.ok(/PCI Northeast deck beams, Closure joints \(DC1\):/.test(rp) && /Distribution reinforcement \(AASHTO 5\.12\.2\.1/.test(rp), 'the PCINE-SDB-2 notes');
  assert.ok(/closure joint concrete carried by this beam/.test(rp) && /Distribution reinforcement required/.test(rp) && /Equivalent strip width, one lane loaded/.test(rp), 'the ld.pc steps');
  ok('the Report: the PCINE notes in the assumptions; the closure joint, DB 06 and bar steps');
  const keys = await p.evaluate(() => Object.keys(localStorage)); assert.ok(keys.every(k => /^psb2\./.test(k)), keys.join(', '));
  assert.deepEqual(errs, [], 'console errors');
  ok(`psb2.* keys only (${keys.length}), 0 console errors`);
  console.log(`ps-bridge-pcine: ${n} checks OK`);
} catch (e) { console.error(e); process.exitCode = 1; } finally { await b.close(); }
