#!/usr/bin/env node
// lldf.html output pop-out windows (OPOP, shared/popout.js): an arrow beside each output tab; the "steps" window is results only,
// writes nothing to localStorage and follows the main window's autosave. Checks: tests/smoke/popout-check.mjs.   node tests/smoke/lldf-popout.mjs
import { checkPopout } from './popout-check.mjs';

await checkPopout({
  file: 'lldf.html', tabs: '#lxOutTabs .lx-tab[data-k]', keyAttr: 'data-k', min: 4, tab: 'steps',
  ready: '#lxOutTabs .lx-tab', hide: ['header.apphead', '#inputPanel'], title: / — LL & DL Distribution \(results window\)$/,
  shown: k => document.getElementById('lxTab_out_' + k).getAttribute('aria-selected') === 'true', out: '#lxPane_out_steps', key: 'lldf_autosave_v1', settle: 3000,
  edit: p => p.$eval('#skew', e => { e.value = String((+e.value || 0) + 5); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }),   // an input edit: the autosave
});
