#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), CFAT (2026-12-10, §4; engine/contfat.js): Fatigue I on the continuous unit and the fatigue of the
// deck bars over the pier (AASHTO LRFD 10th Ed. 5.5.3). Headless Chromium, file://. Made-up bridge: PCI BT-72, two 100 ft spans made
// continuous, the default deck bars over the pier, G2:
//   1. Stresses tab: the card "Fatigue I (5.5.3)" (#card-stfat) shows the continuous rows (M+ / M− and the deck bars), every engine value
//      on the card (data-ev) = the page's compute, the worked steps st.fat.dM, st.fat.bar.* rendered, no KaTeX error;
//   2. the Report has the deck bar fatigue row; the keys written are psb2.* only; 0 console errors. SHOT=<dir> saves ps-cfat.png.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html'), SHOT = process.env.SHOT;
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1500, vh: 1100 });
const otab = t => p.evaluate(t => document.querySelector(`#tabBar [data-otab="${t}"]`).click(), t);
const until = async (f, ms, w) => { const t0 = Date.now(); for (;;) { if (await f()) return; if (Date.now() - t0 > ms) throw new Error('timeout: ' + w); await new Promise(r => setTimeout(r, 200)); } };
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await p.evaluate(() => { localStorage.clear(); const P = PSBModel.newProject(); P.project.name = 'CFAT smoke (made-up bridge)';
    P.spans = { lengths: [100, 100], continuity: 'composite' }; P.xs.skews = [0, 0, 0]; Object.assign(P.base.cont, { on: true, restraint: false });
    P.types = PSBBridge.newTypes(P); PSBBridge.syncSpans(P); P.design = { g: 2, s: 1 };
    localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); });
  await p.reload(); await p.waitForSelector('#tabBar [data-otab]'); await p.waitForTimeout(400);
  const tabs = await p.evaluate(() => [...document.querySelectorAll('#tabBar [data-otab]')].map(e => e.dataset.otab));
  await otab(tabs.find(t => /^str/.test(t)));
  await until(() => p.evaluate(() => !!document.getElementById('card-stfat') && !!document.getElementById('st-st.fat.bar.rng')), 60000, 'the fatigue card and steps');
  const T = await p.evaluate(() => { const P = PSBModel.importJSON(localStorage.getItem('psb2.project.current')).project, R = PSBHoldDown.compute(PSBDesign.inputs(P));
    const at = q => q.split('.').reduce((o, k) => (o == null ? o : o[k]), R), bad = [], card = document.getElementById('card-stfat');
    [...card.querySelectorAll('[data-ev]')].forEach(s => { const v = at(s.dataset.ev), d = +s.dataset.d, div = +s.dataset.div || 0; const want = typeof v === 'number' ? PSBOutKit.fx(div ? v / div : v, d) : null;
      if (want == null || !s.textContent.includes(want)) bad.push(s.dataset.ev + ': ' + s.textContent + ' vs ' + want); });
    return { bad, n: card.querySelectorAll('[data-ev]').length, text: card.textContent.replace(/\s+/g, ' '), cont: !!R.fat.cont, chk: R.checks.filter(c => /^Fatigue I/.test(c.n)).map(c => c.n + ':' + c.pass),
      steps: [...document.querySelectorAll('[id^="st-st.fat."]')].length, katexErr: document.querySelectorAll('.katex-error').length }; });
  assert.ok(T.cont, 'continuous fatigue'); assert.deepEqual(T.bad, []); assert.ok(T.n >= 12, 'values ' + T.n);
  assert.match(T.text, /Deck bars over the pier: range \/ threshold/); assert.match(T.text, /moved over the whole continuous unit/);
  assert.deepEqual(T.chk, ['Fatigue I (strand):true', 'Fatigue I (concrete, 5.5.3.1):true', 'Fatigue I (deck bars, pier, 5.5.3.2):true']);
  assert.ok(T.steps >= 14, 'steps ' + T.steps); assert.equal(T.katexErr, 0);
  ok(`Stresses tab: the fatigue card (${T.n} engine values = compute), ${T.steps} st.fat.* steps, the three Fatigue I checks PASS, no KaTeX error`);
  if (SHOT) { await p.locator('#card-stfat').scrollIntoViewIfNeeded(); await p.locator('#card-stfat').screenshot({ path: path.join(SHOT, 'ps-cfat.png') }); }
  await otab('rpt'); await until(() => p.evaluate(() => /deck bars over the pier/.test((document.querySelector('#rptHost') || {}).textContent || '')), 180000, 'the Report row');
  ok('Report: the Fatigue I row names the deck bars over the pier');
  const keys = await p.evaluate(() => Object.keys(localStorage)); assert.ok(keys.every(k => k.startsWith('psb2.')), 'keys ' + keys.join(', '));
  assert.deepEqual(errs, [], 'console errors: ' + errs.join(' | '));
  ok(`keys written: psb2.* only (${keys.length}); 0 console errors`);
  console.log(`ps-bridge-cfat: ${n} checks passed`);
} finally { await b.close(); }
