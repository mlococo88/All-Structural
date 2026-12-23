#!/usr/bin/env node
// Steel Beam Design - AISC 15th.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "tabAnalysis" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/steel-beam-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Steel Beam Design - AISC 15th.html', tabs: '#tabBar button[data-tab]', min: 6, tab: 'tabAnalysis',
  ready: '#tabBar button.active', page: '#tabPages', hide: ['#hdr', '#govStrip', '#sbDashCol', '#inputPanel'], title: /^Analysis Results — Steel Beam Designer \(results window\)$/,
  shown: k => document.querySelector(`#tabBar [data-tab="${k}"]`).classList.contains('active'), out: '#outputPanel', key: 'sbd_autosave_v1',
  edit: p => p.click('#tabBar [data-tab="tabSchem"]'),   // the first autosave of a new project: a tab change in the main window
});
