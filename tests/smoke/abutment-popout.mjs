#!/usr/bin/env node
// abutment_calculator.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "tab-comb" window is results only, writes
// nothing to localStorage and follows the main window's autosave; it shows its own tab only, and a link to another tab opens there with a way back
// (OPOP2, 2026-12-23). Checks: tests/smoke/popout-check.mjs.   node tests/smoke/abutment-popout.mjs
import assert from 'assert/strict';
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'abutment_calculator.html', tabs: '#tabbar .tab[data-tab]', min: 6, tab: 'tab-comb',
  ready: '#tabbar .tab.active', hide: ['.app-head', '.col-in', '#abDashCol', '#warnbox', '#dashboard', '#tabbar'], title: / — Bridge Abutment Design Calculator \(results window\)$/,
  shown: k => document.querySelector(`#tabbar [data-tab="${k}"]`).classList.contains('active'), out: '#tabpages', key: 'abutcalc_v1_autosave',
  edit: p => p.click('#tabbar [data-tab="tab-loads"]'),   // the first autosave of a new project: a tab change in the main window
  after: async w => {
    const act = () => w.$eval('.tabpage.active', e => e.id);
    assert.equal(await w.$$eval('#abPopBack', a => a.length), 0, 'no Back button on its own tab');
    await w.evaluate(() => gotoPanel('tab-struct', 'o-str-Stem'));
    assert.equal(await act(), 'tab-struct'); assert.match(await w.$eval('#abPopBack', e => e.textContent), /^← Back to 2 · Load Combinations$/);
    await w.click('#abPopBack');
    assert.equal(await act(), 'tab-comb'); assert.equal(await w.$$eval('#abPopBack', a => a.length), 0);
  },
});
