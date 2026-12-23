#!/usr/bin/env node
// BasePlateAnchorDesigner.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "tabPlate" window is
// results only, writes nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.
//   node tests/smoke/bpad-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'BasePlateAnchorDesigner.html', tabs: '#tabBar button[data-bppop]', keyAttr: 'data-bppop', min: 6, tab: 'tabPlate',
  ready: '#tabBar button.active', hide: ['#hdr', '#bpadDashCol', '#inputPanel'], title: /^Base Plate — Base Plate & Anchor Bolt Designer \(results window\)$/,
  shown: k => document.querySelector(`#tabBar [data-bppop="${k}"]`).classList.contains('active'), out: '#tabPages', key: 'bpad_autosave_v1',
  edit: p => p.click('#tabBar [data-bppop="tabAnchor"]'),   // an autosave in the main window: a tab change
});
