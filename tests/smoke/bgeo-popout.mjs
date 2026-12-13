#!/usr/bin/env node
// Bridge Geometry.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each OUTPUT tab (none on the input tabs); the
// "output" (Top of Deck Output) window is results only, writes nothing to localStorage and follows the main window's autosave.
// Checks: tests/smoke/popout-check.mjs.   node tests/smoke/bgeo-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Bridge Geometry.html', tabs: 'header .tabs .tabbtn:is([data-tab="output"],[data-tab="seat"],[data-tab="map"],[data-tab="drawings"])', min: 4, tab: 'output',
  ready: '.tabbtn[aria-selected="true"]', hide: ['header .projbar', '.tabbtn[data-tab="align"]', '.tabbtn[data-tab="bridge"]'],
  title: /^Top of Deck Output — Bridge Geometry \(results window\)$/,
  shown: k => document.getElementById('pane-' + k).classList.contains('active'), out: '#pane-output', key: 'bridgeGeomEngine.project.v1',
  after: async (w, p) => { for (const t of ['align', 'bridge', 'project']) if (await p.$(`.tabbtn[data-tab="${t}"] + .spPopBtn`)) throw new Error('an arrow on the input tab ' + t); },
});
