#!/usr/bin/env node
// Pile Designer (apps/pile-designer), PDSB (2026-12-31): the parts of a long output tab (Results, Graphics, Worked steps, All). Display only.
//   1. Results = one table with a line per check of the tab (value, status, link to its module), the count of failing lines as the tab's red dot;
//   2. Graphics = the figures only, also those inside a closed module; Worked steps = the modules without the figures, the first one opened;
//   3. the choice is kept per tab and after a reload (pd_outSub_v1), not in the project; a link to a module opens the view that shows it;
//   4. all pile types: every output tab with modules offers Results, and no view is empty;
//   5. a stored value with many digits is shown rounded and is not changed; a large stiffness is not shown as 1e+6; the Report does not depend on the view.
//   node tests/smoke/pile-subtabs.mjs
import assert from 'assert/strict';
import { openPile } from './pile-group-uplift.mjs';
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const sleep = (p, t = 500) => p.waitForTimeout(t), MP = { pileType: 'micropile', pdaRev: 11, STL: 86, Plat: 8.207381501496753, cfstEnable: true, bucklingEnable: true };
const sub = async (p, t) => { await p.click(`.out-sub:text-is("${t}")`); await sleep(p, 900); };
// what is on screen in the output panel
const seen = p => p.evaluate(() => { const m = document.querySelector('.main-col'), vis = e => e.getClientRects().length > 0, q = s => [...m.querySelectorAll(s)].filter(vis);
  return { tab: m.getAttribute('data-otab-active'), views: q('.out-sub').map(b => b.textContent), on: q('.out-sub[aria-pressed="true"]').map(b => b.textContent).join(), rows: q('.pd-resT tbody tr').map(r => [...r.children].map(c => c.textContent)),
    mods: q('section[data-module]').map(s => s.getAttribute('data-module')), open: q('section[data-module] > .module-toggle[aria-expanded="true"]').length, figs: q('.pd-gfx-card:not(.pd-res-card) svg, [data-part="gfx"] svg, [data-part="gfx"] .js-plotly-plot').length,
    steps: q('section[data-module] .deriv-line, section[data-module] .rpt-calc, section[data-module] .check-row, section[data-module] .rpt-check').length, tools: q('.out-tools button').length, dot: !!document.querySelector('.out-tab[aria-selected="true"] .out-tab-dot') }; });

const o = await openPile(MP), p = o.p;
try {
  await p.click('#otab-struct'); await sleep(p); let s = await seen(p);
  assert.deepEqual(s.views, ['Results', 'Graphics', 'Worked steps', 'All']); assert.equal(s.on, 'Results'); assert.equal(s.mods.length + s.figs + s.tools, 0, JSON.stringify(s));
  const nm = s.rows.map(r => r[0]), bad = s.rows.filter(r => r[4] === 'FAIL'); assert.ok(['Structural axial — cased', 'Casing flexure at joints', 'Casing shear at joints', 'Combined loading (casing-only D/C)'].every(x => nm.includes(x)), nm.join('; '));
  assert.ok(s.rows.every(r => /^Module (0[345]b?|10)$/.test(r[6])), s.rows.map(r => r[6]).join()); assert.equal(s.dot, bad.length > 0); assert.equal(s.rows.find(r => /shear/.test(r[0]))[6], 'Module 04');
  assert.match(await p.textContent('.pd-res-card .pd-gfx-sub'), new RegExp('^' + bad.length + ' of ' + s.rows.length + ' checks not satisfied')); ok(`Results: ${s.rows.length} checks, ${bad.length} not satisfied, each with its module; nothing else on the tab`);

  await sub(p, 'Graphics'); s = await seen(p); assert.deepEqual(s.mods, ['05', '05b']); assert.ok(s.figs >= 3 && s.steps === 0 && s.rows.length === 0, JSON.stringify(s)); ok(`Graphics: ${s.figs} figures, those of the closed modules 05 and 05b too, no worked steps`);
  await sub(p, 'Worked steps'); s = await seen(p); assert.deepEqual(s.mods, ['03', '04', '05', '05b', '10']); assert.equal(s.open, 1); assert.ok(s.steps > 5 && s.figs === 0 && s.tools === 2, JSON.stringify(s));
  await p.click('.out-tools button:text-is("Expand all")'); await sleep(p, 900); s = await seen(p); assert.equal(s.open, 5); assert.equal(s.figs, 0);
  const tx = await p.evaluate(() => [...document.querySelectorAll('.main-col annotation')].map(x => x.textContent).filter(t => /EI_\{eff\}=/.test(t)).join()); assert.match(tx, /=1,\d{3},\d{3}\\text/); ok('Worked steps: the modules without the figures, the first one opened; EI_eff in full, not 1e+6');

  await p.click('#otab-geom'); await sleep(p); assert.equal((await seen(p)).on, 'Results'); await sub(p, 'All'); s = await seen(p); assert.ok(s.rows.length && s.mods.length === 1);
  await p.click('#otab-struct'); await sleep(p); assert.equal((await seen(p)).on, 'Worked steps');
  assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('pd_outSub_v1'))), { struct: 'steps', geom: 'all' }); assert.ok(!(await p.evaluate(k => localStorage.getItem(k), o.KEY) || '').includes('outSub')); ok('kept per tab, in its own key, not in the project');
  await sub(p, 'Results'); await p.click('.pd-resT tr:has-text("Buckling") button'); await sleep(p, 1200);
  const at = () => p.evaluate(() => { const m = [...document.querySelectorAll('section[data-module]')].filter(x => x.getClientRects().length), b = document.querySelector('.out-subs').getBoundingClientRect(); return { sub: document.querySelector('.out-sub[aria-pressed="true"]').textContent, near: m.map(x => [x.getAttribute('data-module'), Math.round(x.getBoundingClientRect().top - b.bottom)]).filter(x => x[1] > -2 && x[1] < 900)[0], open: !!document.getElementById('module-body-10') }; });
  let a = await at(); assert.equal(a.sub, 'Worked steps'); assert.ok(a.open); assert.ok(a.near, JSON.stringify(a));
  await sub(p, 'Results'); await p.evaluate(() => [...document.querySelectorAll('#pdDash .pdsp-chip')].find(x => /^Combined \(casing\)/.test(x.textContent)).click()); await sleep(p, 1200); a = await at(); assert.equal(a.sub, 'Worked steps'); assert.equal(a.near[0], '05'); ok('the links of the table and of the check summary open the module in Worked steps');

  const f = await p.evaluate(() => { const i = [...document.querySelectorAll('aside.input-rail input')].filter(x => /^8\.207/.test(x.value))[0]; return i && { v: i.value, t: i.title }; });
  assert.ok(f, 'the load field'); assert.deepEqual(f, { v: '8.207382', t: 'Stored value: 8.207381501496753' }); await sleep(p, 900);
  assert.ok((await p.evaluate(k => localStorage.getItem(k), o.KEY)).includes('8.207381501496753')); ok('a load of 16 digits: shown as 8.207382, stored unchanged');
  assert.deepEqual(o.errs, []);
} finally { await o.b.close(); }

for (const [pileType, tabs] of [['micropile', 'geom geo lat struct cap test group'], ['hpile', 'geom geo lat struct group'], ['iab', 'geom simp']]) {
  const q = await openPile({ pileType, pdaRev: 11, hpPhiRev: 2, groupEnable: true, groupNrows: 3, groupNcols: 3, groupSpacingIn: 48 }); const out = [];
  try {
    for (const t of tabs.split(' ')) {
      await q.p.click('#otab-' + t); await sleep(q.p, 300); let s = await seen(q.p); assert.equal(s.on, 'Results', pileType + ' ' + t); assert.ok(s.rows.length || s.mods.length, pileType + ' ' + t + ' results'); assert.equal(s.rows.some(r => r[4] === 'FAIL'), s.dot, pileType + ' ' + t + ' dot');
      if (s.views.includes('Graphics')) { await sub(q.p, 'Graphics'); s = await seen(q.p); assert.ok(s.figs > 0 && s.steps === 0, pileType + ' ' + t + ' graphics ' + JSON.stringify(s)); }
      await sub(q.p, 'Worked steps'); s = await seen(q.p); assert.ok(s.open >= 1, pileType + ' ' + t + ' steps'); out.push(t + (s.views.includes('Graphics') ? '+g' : ''));
    }
    for (const t of ['summary', 'report']) { await q.p.click('#otab-' + t); await sleep(q.p, 300); assert.equal((await seen(q.p)).views.length, 0); }
    assert.deepEqual(q.errs, []); ok(`${pileType}: ${out.join(' ')}`);
  } finally { await q.b.close(); }
}
console.log(`${n} checks passed`);
