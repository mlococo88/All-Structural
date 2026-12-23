#!/usr/bin/env node
// Section Property Calculator.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "props" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/spc-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Section Property Calculator.html', tabs: '#tabBar button[id^="tab_"]', keyAttr: 'id', keyPrefix: 'tab_', min: 8, tab: 'props',
  ready: '#tabBar button.active', page: '#tabPages', hide: ['#hdr', '#govStrip', '#spcDashCol', '#inputPanel'], title: /^Properties — Section Property Calculator \(results window\)$/,
  shown: k => document.getElementById('tab_' + k).classList.contains('active'), out: '#outputPanel', key: 'spc_autosave_v1',
});
