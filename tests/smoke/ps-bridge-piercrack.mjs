#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), PCR (2026-12-03) in the page: crack control of the deck bars over the pier (AASHTO LRFD 10th Ed.
// Art. 5.6.7, Service I; engine/piercrack.js). Headless Chromium, file://, the CDN libraries from tests/libs. Made-up bridge: PCI BT-72, two
// 100 ft spans made continuous, deck bars A_s 16 in² at 4.5 in (the defaults), spacing 6 in, G2:
//   1. Bridge layout tab, continuity card: the three inputs (bar spacing, d_c, exposure; the exposure select shows Class 2 for a project
//      that has no value); choosing Class 1 saves base.cont.cls1 = true;
//   2. Flexure tab: the card "Deck crack control at the pier (5.6.7)" (#card-fxpcr), every engine value on the tab (data-ev) = the page's
//      computeAll, the worked steps fx.pcr.* rendered, no KaTeX error; the two checks in the check summary (Flexure group);
//   3. the Report has the card's heading; the keys written are psb2.* only; 0 console errors. SHOT=<dir> saves ps-pcr.png.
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
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await p.evaluate(() => { localStorage.clear(); const P = PSBModel.newProject(); P.project.name = 'PCR smoke (made-up bridge)';
    P.spans = { lengths: [100, 100], continuity: 'composite' }; P.xs.skews = [0, 0, 0]; Object.assign(P.base.cont, { on: true, restraint: false, sBar: 6 });
    P.types = PSBBridge.newTypes(P); PSBBridge.syncSpans(P); P.design = { g: 2, s: 1 };
    localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); });
  await reload();
  // 1. the inputs
  await itab('layout'); await until(() => p.evaluate(() => !!document.getElementById('i_base.cont.sBar')), 60000, 'the continuity card inputs');
  const I = await p.evaluate(() => ({ s: document.getElementById('i_base.cont.sBar').value, dc: document.getElementById('i_base.cont.dc').value, cls: document.getElementById('i_base.cont.cls1').selectedOptions[0].textContent }));
  assert.equal(I.s, '6'); assert.equal(I.dc, ''); assert.match(I.cls, /^Class 2/);
  await p.evaluate(() => { const e = document.getElementById('i_base.cont.cls1'); e.value = 'true'; e.dispatchEvent(new Event('change', { bubbles: true })); });
  await until(() => p.evaluate(() => PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project.base.cont.cls1 === true), 30000, 'cls1 saved');
  ok('continuity card: bar spacing 6, d_c blank, exposure Class 2 shown for a project without the value; Class 1 chosen → base.cont.cls1 = true saved');
  // 2. the Flexure tab
  await otab('flex'); await until(() => p.evaluate(() => !!document.getElementById('card-fxpcr') && !!document.getElementById('st-fx.pcr.smax')), 60000, 'the crack control card');
  const T = await p.evaluate(() => { const P = PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project, R = PSBHoldDown.compute(PSBDesign.inputs(P));
    const at = q => q.split('.').reduce((o, k) => (o == null ? o : o[k]), R), bad = [], pane = document.querySelector('#out') || document.body;
    [...pane.querySelectorAll('[data-ev]')].forEach(s => { const v = at(s.dataset.ev), d = +s.dataset.d, div = +s.dataset.div || 0; const want = typeof v === 'number' ? PSBOutKit.fx(div ? v / div : v, d) : null; if (want !== s.textContent) bad.push(`${s.dataset.ev}: ${s.textContent} vs ${want}`); });
    const card = document.getElementById('card-fxpcr');
    return { bad, n: card.querySelectorAll('[data-ev]').length, text: card.textContent.replace(/\s+/g, ' '), ge: R.pcr.ge, chk: R.checks.filter(c => /\(pier, 5\.6\.7\)/.test(c.n)).map(c => c.n + ':' + c.pass),
      steps: [...document.querySelectorAll('[id^="st-fx.pcr."]')].length, katexErr: document.querySelectorAll('.katex-error').length }; });
  assert.deepEqual(T.bad, []); assert.ok(T.n >= 10, 'values ' + T.n); assert.equal(T.ge, 1); assert.match(T.text, /Class 1/); assert.match(T.text, /5\.6\.7 applies/);
  assert.deepEqual(T.chk, ['Deck crack control (pier, 5.6.7):true', 'Deck bar stress (pier, 5.6.7):true']); assert.ok(T.steps >= 12, 'steps ' + T.steps); assert.equal(T.katexErr, 0);
  ok(`Flexure tab: the crack control card (${T.n} engine values = computeAll), ${T.steps} fx.pcr.* steps, both checks PASS, Class 1 (γ_e 1.00)`);
  if (SHOT) { await p.locator('#card-fxpcr').scrollIntoViewIfNeeded(); await p.locator('#card-fxpcr').screenshot({ path: path.join(SHOT, 'ps-pcr.png') }); }
  // 3. the Report
  await otab('rpt'); await until(() => p.evaluate(() => /Deck crack control at the pier \(5\.6\.7\)/.test((document.querySelector('#rptHost') || {}).textContent || '')), 180000, 'the Report card');
  ok('Report: the crack control card');
  const keys = await p.evaluate(() => Object.keys(localStorage)); assert.ok(keys.every(k => k.startsWith('psb2.')), 'keys ' + keys.join(', '));
  assert.deepEqual(errs, [], 'console errors: ' + errs.join(' | '));
  ok(`keys written: psb2.* only (${keys.length}); 0 console errors`);
  console.log(`ps-bridge-piercrack: ${n} checks passed`);
} finally { await b.close(); }
