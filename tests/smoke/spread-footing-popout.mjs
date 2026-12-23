#!/usr/bin/env node
// Spread Footing.html output pop-out windows (OPOP, shared/popout.js): the arrow beside each output tab; the Bearing tab's window is
// results only (no input panel or header buttons), writes nothing to localStorage and follows a footing width change made in the main
// window (sfd_auto). Checks: tests/smoke/popout-check.mjs.   node tests/smoke/spread-footing-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'Spread Footing.html', tabs: '#tabbar button[data-tab]', min: 10, tab: 'tab-bearing',
  ready: '#tab-schem svg, #tab-schem canvas, #tab-schem table',
  hide: ['#sfdHdr', '#sfdDashCol', '#consistency', '#inputPanel'], title: /^Bearing — Shallow Foundation Design \(results window\)$/,
  shown: k => { const e = document.getElementById(k); return !!e && e.classList.contains('active') && document.querySelector(`#tabbar [data-tab="${k}"]`).classList.contains('active'); },
  out: '#tab-bearing', key: 'sfd_auto', changes: true,
  edit: p => p.$eval('[data-path="geom.B"]', e => { e.value = String(+e.value + 1.5); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }),
});
