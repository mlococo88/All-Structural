#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), PCINE-SDB (2026-12-10, engineer's request): the PCI Northeast solid deck beams (PCINER-25-DB
// sheet DB 03) in the girder picker and on the tabs. Headless Chromium, file://. Made-up bridge: 5 PCINE SDB48-15 beams at 47.5 in, one
// 35 ft span, no topping, 10 straight strands at 2½ in:
//   1. the girder picker has the group "PCI Northeast — solid deck beams (PCINER-25-DB sheet DB 03)" with the 16 beams, before Custom;
//   2. Girders & strands: the note #secPcineNote (grinding allowance, DB 06 distribution, Auto design) with its tab links;
//   3. Section properties: the source line and the note (sheet DB 03, interior beam, the rectangle drawn); A 700 in², I 13,292 in⁴ shown;
//   4. Loads & LLDF: type (g) card with the note #pcineDfNote (sheet DB 06, Art. 4.6.2.3);
//   5. the Report's assumptions carry the note; 0 console errors; psb2.* keys only. SHOT=<dir> saves ps-pcine-*.png.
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
    P.xs.bays = [47.5 / 12, 47.5 / 12, 47.5 / 12, 47.5 / 12]; P.spans.lengths = [35];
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
  assert.equal(pk.next, 'Custom'); assert.match(pk.prev, /^MassDOT — deck beams/);
  ok(`the girder picker: "${pk.label}", ${pk.opts.length} beams, after the MassDOT deck beams, before Custom`);
  // 2. Girders & strands: the note
  await until(() => p.evaluate(() => !!document.getElementById('secPcineNote')), 60000, 'the PCINE note on the Girders & strands tab');
  const gn = await p.evaluate(() => { const e = document.getElementById('secPcineNote'); return { t: e.textContent, links: [...e.querySelectorAll('a[data-gotab]')].map(a => a.dataset.gotab) }; });
  assert.match(gn.t, /Grinding allowance/); assert.match(gn.t, /sheet DB 06/); assert.match(gn.t, /Auto design does not search the PCI Northeast sections/); assert.deepEqual(gn.links, ['lds', 'sec']);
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
  const ld = await p.evaluate(() => ({ t: document.getElementById('pcineDfNote').textContent, card: /type \(g\)/.test(document.body.textContent) }));
  assert.match(ld.t, /Art\. 4\.6\.2\.3/); assert.match(ld.t, /beam spacing \/ E/); assert.ok(ld.card, 'the type (g) card');
  await shot('loads');
  ok('Loads & LLDF: the type (g) card with the note (the guide\'s 4.6.2.3 equivalent strip against the app\'s type (f) / (g))');
  // 5. the Report
  await otab('rpt'); await p.waitForSelector('.rp-doc .rp-step', { timeout: 180000 }); await p.waitForTimeout(500);
  const rp = await p.evaluate(() => document.querySelector('.rp-doc').textContent);
  assert.ok(/PCINE SDB48-15: Grinding allowance/.test(rp) && /sheet DB 06/.test(rp), 'the Report assumptions');
  ok('the Report: the PCINE note in the assumptions');
  const keys = await p.evaluate(() => Object.keys(localStorage)); assert.ok(keys.every(k => /^psb2\./.test(k)), keys.join(', '));
  assert.deepEqual(errs, [], 'console errors');
  ok(`psb2.* keys only (${keys.length}), 0 console errors`);
  console.log(`ps-bridge-pcine: ${n} checks OK`);
} catch (e) { console.error(e); process.exitCode = 1; } finally { await b.close(); }
