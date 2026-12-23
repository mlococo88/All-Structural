#!/usr/bin/env node
// Timber Beam Check.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "bend" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/timber-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Timber Beam Check.html', tabs: '#tabBar button[id^="tab_"]', keyAttr: 'id', keyPrefix: 'tab_', min: 10, tab: 'bend',
  ready: '#tabBar button.active', hide: ['#hdr', '#govStrip', '#tbcDashCol', '#inputPanel'], title: /^Bending — Timber Beam Check \(results window\)$/,
  shown: k => document.getElementById('tab_' + k).classList.contains('active'), out: '#tabPages', key: 'tbc_autosave_v1',
});
