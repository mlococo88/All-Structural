#!/usr/bin/env node
// Pile Designer (apps/pile-designer) output pop-out windows (PDPOP 2026-12-31, shared/popout.js): the arrow beside each output tab; the Structural tab's window is
// results only (no header, input or check summary column), writes nothing to localStorage and follows a load change made in the main window.
// Checks: tests/smoke/popout-check.mjs. Then the results run with a button (P_cr, Run all cases) reach the window, for the same inputs only.
//   node tests/smoke/pile-popout.mjs
import assert from 'node:assert/strict';
import { checkPopout } from './popout-check.mjs';
import { openPile } from './pile-group-uplift.mjs';

const SAVED = { pileType: 'micropile', pdaRev: 11, STL: 86, Plat: 6, bucklingEnable: true, lateralSource: 'py' };
await checkPopout({
  file: 'apps/pile-designer/index.html', tabs: '.out-tabs button.out-tab', keyAttr: 'id', keyPrefix: 'otab-', min: 10, tab: 'struct',
  ls: { micropile_lrfd_inputs_v1: JSON.stringify(SAVED) }, ready: '#otab-nomen',
  hide: ['.pd-hdr', 'aside.input-rail', '#pdDashCol', '.pd-split', '.pd-foot'], title: /^Structural — Pile Designer \(results window\)$/,
  shown: k => { const m = document.querySelector('.main-col'); return !!m && m.getAttribute('data-otab-active') === k; },
  out: '.main-col', key: 'micropile_lrfd_inputs_v1', changes: true,
  go: () => window.__pdSetOutTab('geom'),
  edit: async p => { await p.click('.rail-tab:has-text("Loads")'); const f = p.locator('input[aria-label="Case 1 axial load, kip"]'); await f.fill('95'); await f.blur(); },
  draws: { nomen: '#pd-nomen .nm-t', report: '#pd-report-tab .rp-doc .rp-step', latgfx: '#pd-latgfx .js-plotly-plot .main-svg' },
  errOk: /^(\[popout\] )?Failed to load resource: net::ERR_FAILED$/,   // cdn.tailwindcss.com is blocked in the smokes (a missing local file is ERR_FILE_NOT_FOUND)
});

// P_cr and "Run all cases" are run with a button and not saved: the main window gives them to the pop-out window, for the same inputs only
const o = await openPile({ ...SAVED, bklTab: 'pcrit', loadCases: [{ name: 'Alpha', type: 'strength', STL: 86, Plat: 6, Mhead: 0 }, { name: 'Bravo', type: 'strength', STL: 60, Plat: 4, Mhead: 0 }], activeCase: 0 }), p = o.p;
try {
  await o.tab('struct'); if (!await p.evaluate(() => /Compute P/.test(document.querySelector('.main-col').textContent))) await o.module(/^10/); const btn = t => q => q.evaluate(x => { const e = [...document.querySelectorAll('button')].find(b => new RegExp(x).test(b.textContent)); if (!e) throw new Error('no button ' + x); e.click(); }, t);
  const [w] = await Promise.all([p.context().waitForEvent('page'), p.evaluate(() => document.querySelector('span.spPopBtn[data-sppop="struct"]').click())]);
  await w.waitForSelector('#spPopBar', { timeout: 60000 }); await w.waitForTimeout(2000);
  const buck = q => q.evaluate(() => { const t = [...document.querySelectorAll('.main-col .pd-res-card tr')].find(x => /^Buckling/.test(x.textContent)); return t ? t.textContent : ''; });
  const cap0 = await buck(p); assert.match(cap0, /kip/); assert.equal(await buck(w), cap0, 'the same buckling result before the ramp');
  await btn('^(Compute|Recompute) P')(p); await p.waitForFunction(() => [...document.querySelectorAll('button')].some(b => /^Recompute P/.test(b.textContent)), null, { timeout: 90000 }); await p.waitForTimeout(1500);
  const cap1 = await buck(p); assert.notEqual(cap1, cap0, 'the ramp changes the buckling resistance'); assert.equal(await buck(w), cap1, 'the pop-out window shows the resistance of the P_cr ramp run in the main window');
  // the case envelope: the Summary's case table in both windows
  const env = q => q.evaluate(() => { const t = [...document.querySelectorAll('.main-col [data-otab="summary"]')].map(x => x.textContent).join(' '); return (t.match(/Bravo/g) || []).length; });
  const n0 = await env(w); await p.evaluate(() => [...document.querySelectorAll('.rail-tab')].find(b => /^Loads/.test(b.textContent)).click()); await p.waitForTimeout(300);
  await btn('^Run all cases')(p); await p.waitForFunction(() => ![...document.querySelectorAll('button')].some(b => /running/.test(b.textContent)), null, { timeout: 90000 }); await p.waitForTimeout(3000);
  assert.ok(await env(p) > n0, 'the case run shows in the main window'); assert.equal(await env(w), await env(p), 'and in the pop-out window'); assert.equal(await buck(w), await buck(p));
  assert.deepEqual(o.errs, []); console.log('ok  P_cr and the case runs reach the pop-out window');
} finally { await o.b.close(); }
