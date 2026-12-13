#!/usr/bin/env node
// abutment_calculator.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "tab-comb" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/abutment-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'abutment_calculator.html', tabs: '#tabbar .tab[data-tab]', min: 6, tab: 'tab-comb',
  ready: '#tabbar .tab.active', hide: ['.col-in', '#hdrActs'], title: / — Bridge Abutment Design Calculator \(results window\)$/,
  shown: k => document.querySelector(`#tabbar [data-tab="${k}"]`).classList.contains('active'), out: '#tabpages', key: 'abutcalc_v1_autosave',
  edit: p => p.click('#tabbar [data-tab="tab-loads"]'),   // the first autosave of a new project: a tab change in the main window
});
