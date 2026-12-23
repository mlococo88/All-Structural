#!/usr/bin/env node
// apps/crane-pick/index.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "summary" window is
// results only, writes nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.
//   node tests/smoke/crane-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'apps/crane-pick/index.html', tabs: '#tabBar button[data-otab]', keyAttr: 'data-otab', min: 8, tab: 'summary',
  ready: '#tabBar button[aria-selected="true"]', hide: ['#hdr', '#appFoot', '#inputPanel'], title: /^Summary — Crane Pick Analyzer \(results window\)$/,
  shown: k => document.querySelector(`#tabBar [data-otab="${k}"]`).getAttribute('aria-selected') === 'true', out: '#out', key: 'crane.project.current',
});
