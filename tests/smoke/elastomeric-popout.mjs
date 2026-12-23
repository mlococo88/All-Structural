#!/usr/bin/env node
// elastomeric_design_module.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "tab-des" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/elastomeric-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'elastomeric_design_module.html', tabs: '#tabbar .tab[data-tab]', min: 5, tab: 'tab-des',
  ready: '#tabbar .tab.active', hide: ['.wrap>header', '#edmSumCol', '#dashboard', '#inputPanel'], title: /^Design Checks — Bearing Assembly Design Module \(results window\)$/,
  shown: k => document.querySelector(`#tabbar [data-tab="${k}"]`).classList.contains('active'), out: '#tabs', key: 'edm_v1_autosave',
});
