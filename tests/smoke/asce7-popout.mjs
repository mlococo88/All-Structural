#!/usr/bin/env node
// ASCE7-16 Load Generator.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "snow" window is
// results only, writes nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.
//   node tests/smoke/asce7-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'ASCE7-16 Load Generator.html', tabs: '#tabs .tab[data-tab]', min: 10, tab: 'snow',
  ready: '#tabs .tab.on', hide: ['#titlebar', '#a7lsCol', '#inpanel'], title: /^Snow — ASCE 7-16 Load Generator \(results window\)$/,
  shown: k => document.querySelector(`#tabs [data-tab="${k}"]`).classList.contains('on'), out: '#outbody', key: 'asce7bldg.autosave',
});
