#!/usr/bin/env node
// Bridge Substructure Loading.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "summary" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/bsl-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Bridge Substructure Loading.html', tabs: '#tab-bar .tab-btn[data-tab]', min: 8, tab: 'summary',
  ready: '#tab-bar .tab-btn.active', hide: ['.app>.side'], title: / — SubLoads \(results window\)$/,
  shown: k => document.querySelector(`#tab-bar [data-tab="${k}"]`).classList.contains('active'), out: '#tab-panels', key: 'subloads_v1', settle: 2500,
});
