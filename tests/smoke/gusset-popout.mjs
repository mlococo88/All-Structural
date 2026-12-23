#!/usr/bin/env node
// Gusset Plate Rating.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "checks" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/gusset-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Gusset Plate Rating.html', tabs: '#tab-bar .tab-btn[data-tab]', min: 6, tab: 'checks',
  ready: '#tab-summary', hide: ['body>header', '#gpDashCol', '#status-bar', '#side'], title: / — Gusset Plate Rating \(results window\)$/,
  shown: k => document.getElementById('tab-' + k).classList.contains('active'), out: '#tab-checks', key: 'gussetRating.autosave.v1',
});
