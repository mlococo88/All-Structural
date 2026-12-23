#!/usr/bin/env node
// Stone Masonry Arch Load Rating.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "dl" window is results only, writes
// nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/arch-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Stone Masonry Arch Load Rating.html', tabs: '#tabs button[data-tab]', min: 6, tab: 'dl',
  ready: '#tabs button.on', also: ['#outTop'], hide: ['#hdr', '#arDashCol', '#inPanel', '#tabs'], title: /^Dead Load — Stone Masonry Arch Load Rating \(results window\)$/,
  shown: k => document.querySelector(`#tabs [data-tab="${k}"]`).classList.contains('on'), out: '#panes', key: 'stoneArchLR.autosave',
  edit: p => p.click('#tabs [data-tab="ll"]'),   // the first autosave of a new project: a tab change in the main window
});
