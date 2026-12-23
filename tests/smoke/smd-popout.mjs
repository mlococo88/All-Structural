#!/usr/bin/env node
// Shear and Moment Diagrams.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "rpt" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/smd-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Shear and Moment Diagrams.html', tabs: '#smdViewTabs button[data-v]', keyAttr: 'data-v', min: 2, tab: 'rpt',
  ready: '#smdViewTabs button.on', hide: ['body>header', '#smdDashCol', '.layout>.sb'], title: /^Report — Multi-Span Beam Pro \(results window\)$/,
  shown: k => document.querySelector(`#smdViewTabs [data-v="${k}"]`).classList.contains('on'), out: '#smdRpt', key: 'smd_auto_v1',
});
