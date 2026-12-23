#!/usr/bin/env node
// Light Pole and Sign Post.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "summary" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/light-pole-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Light Pole and Sign Post.html', tabs: '#tabBar button[data-tab]', min: 8, tab: 'summary',
  ready: '#tabBar button.on', hide: ['header.masthead', '#lppDashCol', '.grid2>.col-in'], title: /^Summary — Light Pole and Sign Post \(results window\)$/,
  shown: k => document.querySelector(`#tabBar [data-tab="${k}"]`).classList.contains('on'), out: '#page-summary', key: 'lpp_session_v1',
});
