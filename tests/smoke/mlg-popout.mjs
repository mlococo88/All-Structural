#!/usr/bin/env node
// Moving Load Generator.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "rpt" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/mlg-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Moving Load Generator.html', tabs: '#mlgOutTabs button[data-ot]', keyAttr: 'data-ot', min: 2, tab: 'rpt',
  ready: '#mlgOutTabs button.on', hide: ['header.hdr', '#mlgDashCol', '.body>aside'], title: /^Report — BridgeLoad Pro \(results window\)$/,
  shown: k => document.querySelector(`#mlgOutTabs [data-ot="${k}"]`).classList.contains('on'), out: '#mlgReport', key: 'movingLoadGen.autosave.v1',
});
