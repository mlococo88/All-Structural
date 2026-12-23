#!/usr/bin/env node
// Bridge Substructure Loading.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "summary" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/bsl-popout.mjs
import assert from 'assert/strict';
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Bridge Substructure Loading.html', tabs: '#tab-bar .tab-btn[data-tab]', min: 8, tab: 'summary',
  ready: '#tab-bar .tab-btn.active', hide: ['body>header', '.strip', '#slDashCol', '.app>.side'], title: / — SubLoads \(results window\)$/,
  shown: k => document.querySelector(`#tab-bar [data-tab="${k}"]`).classList.contains('active'), out: '#tab-panels', key: 'subloads_v1', settle: 2500,
  after: async (w, p) => {
    /* SL3DHOST: the 3D view also when the page starts on the 3D tab (its window, and the main window reloaded on it) */
    const model = pg => pg.waitForFunction(() => { const c = document.querySelector('#v3-host canvas'); return c && c.offsetWidth > 300 && getComputedStyle(document.getElementById('v3-msg')).display === 'none' && V3.root; }, null, { timeout: 20000 });
    await w.goto(w.url().replace(/popout=.*$/, 'popout=v3d')); await model(w);
    await p.click('#tab-bar [data-tab="v3d"]'); await model(p); await p.waitForTimeout(800); await p.reload(); await model(p);
    // OPOP3: the Drawings and Report windows (not in P.ui.tab: the redrawn bar marks another tab): no Back button on their own tab, one after a link to the marked tab
    for (const k of ['drawings', 'report']) {
      await w.goto(w.url().replace(/popout=.*$/, 'popout=' + k)); await w.waitForSelector('#spPopBar'); await w.waitForTimeout(1500);
      const act = () => w.$eval('.tab-panel.active', e => e.id), n = () => w.$$eval('#spPopBack', a => a.length);
      assert.equal(await act(), 'tab-' + k); assert.equal(await n(), 0, k + ': no Back button on its own tab');
      await w.evaluate(() => { const a = document.createElement('span'); document.body.append(a); a.onclick = () => showTab('summary'); a.click(); a.remove(); }); await w.waitForSelector('#spPopBack');
      assert.equal(await act(), 'tab-summary'); await w.click('#spPopBack'); assert.equal(await act(), 'tab-' + k); await w.waitForTimeout(50); assert.equal(await n(), 0);
    }
  },
});
