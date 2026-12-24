#!/usr/bin/env node
// abutment_calculator.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "tab-comb" window is results only, writes
// nothing to localStorage and follows the main window's autosave; it shows its own tab only, and a link to another tab opens there with a way back
// (OPOP2, OPOP3, 2026-12-23). Checks: tests/smoke/popout-check.mjs.   node tests/smoke/abutment-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'abutment_calculator.html', tabs: '#tabbar .tab[data-tab]', min: 6, tab: 'tab-comb',
  ready: '#tabbar .tab.active', hide: ['.app-head', '.col-in', '#abDashCol', '#warnbox', '#dashboard', '#tabbar'], title: / — Bridge Abutment Design Calculator \(results window\)$/,
  shown: k => document.querySelector(`#tabbar [data-tab="${k}"]`).classList.contains('active'), out: '#tabpages', key: 'abutcalc_v1_autosave',
  edit: p => p.click('#tabbar [data-tab="tab-loads"]'),   // the first autosave of a new project: a tab change in the main window
  go: () => gotoPanel('tab-struct', 'o-str-Stem'),
  draws: { 'tab-dwg': '#tab-dwg svg' },
});
