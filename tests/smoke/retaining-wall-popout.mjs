#!/usr/bin/env node
// Retaining Wall Designer.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "stability" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/retaining-wall-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Retaining Wall Designer.html', tabs: '.main .tab-bar .tab-btn[data-tab]', min: 9, tab: 'stability',
  ready: '#tab-overview', hide: ['body>header', '#rwDashCol', '#side'], title: /^Stability — Retaining Wall Designer \(results window\)$/,
  shown: k => document.getElementById('tab-' + k).classList.contains('active'), out: '#tab-stability', key: 'retaincalcpro.autosave.v1',
  draws: { drawings: '#tab-drawings svg' },
});
