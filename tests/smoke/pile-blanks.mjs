#!/usr/bin/env node
// Pile Designer (apps/pile-designer), PDBL (2026-12-31): a blank number field in use withholds the results, by its name on screen, like a negative value.
//   1. each field of the input panel that can be blank: cleared -> no PASS / FAIL count, the field named and marked; no stored name (LbProvided) shown;
//   2. the value typed back: same check summary, open tab, open modules and scroll position; no NaN is drawn meanwhile;
//   3. the Report and the print hold only the list of inputs; the pile results hand-off is withheld;
//   4. a project saved with a blank opens with the blank (before: the default was filled in); a blank the project does not need goes to its default;
//   5. a field where a blank has a meaning (y0 limit) withholds nothing.
//   node tests/smoke/pile-blanks.mjs
import assert from 'assert/strict';
import { openPile } from './pile-group-uplift.mjs';
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const wait = (p, t = 700) => p.waitForTimeout(t);
const field = l => `aside.input-rail .pd-f:has(.pd-f-l:has-text("${l}")) input >> nth=0`;
const rail = (p, t) => p.evaluate(x => [...document.querySelectorAll('.rail-tab')].find(b => b.textContent === x).click(), t);
const st = p => p.evaluate(() => { const m = document.querySelector('.main-col'), vis = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  return { sum: document.querySelector('#pdDashCol').textContent, tab: m.getAttribute('data-otab-active'), top: m.scrollTop, held: m.classList.contains('is-held'), list: [...document.querySelectorAll('#pdNegBlock li')].filter(vis).map(x => x.textContent),
    open: [...document.querySelectorAll('section[data-module] > .module-toggle[aria-expanded="true"]')].length, seen: [...m.querySelectorAll('section[data-module], .pd-res-card, .pd-gfx-card')].filter(vis).length,
    marked: [...document.querySelectorAll('aside.input-rail [data-pdneg]')].length, nan: [...document.querySelectorAll('svg *')].filter(e => [...e.attributes].some(a => /NaN/.test(a.value))).length }; });
const SETS = {
  micropile: { cfg: { pileType: 'micropile', pdaRev: 11, STL: 86, Plat: 6 }, f: ['Cased length', 'Bond length', 'Plunge depth', 'Stickup / free length', 'Cap embedment', 'Casing OD', 'Wall t', 'Corrosion', "Cap f'c"] },
  hpile: { cfg: { pileType: 'hpile', pdaRev: 11, hpPhiRev: 2, STL: 86, Plat: 6 }, f: ['Embedded length', 'Stickup / free length', 'Depth d', 'Flange width', 'φc axial', 'φv shear', 'φ geo sand/silt'] }
};
for (const [pt, S] of Object.entries(SETS)) { const o = await openPile(S.cfg), p = o.p;
  try {
    await p.setViewportSize({ width: 1500, height: 900 }); await rail(p, 'Pile'); await wait(p, 300); const a = await st(p); assert.match(a.sum, /PASS/); assert.equal(a.held, false);
    for (const l of S.f) { const v = await p.inputValue(field(l)); await p.fill(field(l), ''); await wait(p, 400); const s = await st(p);
      assert.match(s.sum, /INPUT NEEDED results withheld/, l); assert.ok(!/PASS|FAIL/.test(s.sum), l); assert.equal(s.list.length, 1); assert.ok(s.list[0].endsWith('is blank: enter a value.') && /›|φ/.test(s.list[0]), s.list[0]);
      assert.equal(s.seen, 0, l); assert.equal(s.marked, 1, l); assert.equal(s.nan, 0, l + ': NaN drawn');
      await p.fill(field(l), v); await wait(p, 400); const b = await st(p); assert.equal(b.sum, a.sum, l + ': check summary back'); }
    assert.deepEqual(o.errs, []); ok(`${pt}: ${S.f.length} fields, each withholds the results by its name and gives them back`);

    if (pt === 'micropile') {
      await p.click('#otab-struct'); await wait(p); await p.click('.out-sub:text-is("Worked steps")'); await wait(p); await p.click('.out-tools button:text-is("Expand all")'); await wait(p, 1200);
      await p.evaluate(() => { document.querySelector('.main-col').scrollTop = 1500; }); await wait(p, 200); const c = await st(p); assert.equal(c.top, 1500); assert.ok(c.open >= 4);
      await p.fill(field('Bond length'), ''); await wait(p); let s = await st(p); assert.equal(s.seen, 0); assert.equal(s.tab, 'struct'); assert.ok(s.held);
      const inView = await p.evaluate(() => { const r = document.querySelector('#pdNegBlock').getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }); assert.ok(inView, 'the list is in view at any scroll position');
      await p.fill(field('Bond length'), '27'); await wait(p); s = await st(p); assert.ok(Math.abs(s.top - 1500) <= 2, 'scroll ' + s.top); assert.equal(s.open, c.open); assert.equal(s.tab, 'struct'); assert.equal(s.seen, c.seen);
      ok('open tab, open modules and scroll position are the same when the value is back');

      await p.fill(field('Bond length'), ''); await p.fill(field('Stickup / free length'), ''); await wait(p); await p.click('#otab-report'); await wait(p, 1500);
      const rp = await p.textContent('#pd-report-tab'); assert.match(rp, /Input needed — results withheld/); assert.match(rp, /Bond length\s*blank\s*a value/); assert.match(rp, /Stickup \/ free length\s*blank/); assert.ok(!/Summary of results/.test(rp));
      const pr = await p.evaluate(() => [...document.querySelectorAll('.print-only')].map(x => x.textContent).join(' ')); assert.match(pr, /results withheld/); assert.ok(!/D\/C/.test(pr));
      assert.match(await p.evaluate(() => PileResultsXfer.build().err || ''), /^Input error: results are withheld/);
      ok('Report, print and pile results hand-off: withheld, only the list of inputs');

      await wait(p, 1200); await p.reload(); await wait(p, 4000); await p.click('#otab-summary'); await wait(p); s = await st(p); assert.match(s.sum, /INPUT NEEDED/); assert.equal(s.list.length, 2); await rail(p, 'Pile'); assert.equal(await p.inputValue(field('Bond length')), '');
      ok('reload: the blanks are still blank, results withheld');
      await p.fill(field('Bond length'), '27'); await p.fill(field('Stickup / free length'), '-1'); await wait(p); s = await st(p); assert.match(s.sum, /PASS/); ok('a negative stickup is a value');
      await rail(p, 'Bond / p-y'); await wait(p, 300);
      const y0 = await p.evaluate(() => { const i = document.querySelector('aside.input-rail [aria-label*="y₀"], aside.input-rail input[title*="blank = 0.25"]') || [...document.querySelectorAll('aside.input-rail input[type=number]')].find(x => /blank = 0\.25/.test((x.closest('div') || x).parentElement.textContent) && x.value === '0.25'); if (!i) return false; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); return true; });
      assert.ok(y0, 'y0 limit field'); await wait(p); s = await st(p); assert.match(s.sum, /PASS/); assert.equal(await p.$('.pd-blank-banner'), null); ok('blank y0 limit = 0.25: nothing withheld');
    }
  } finally { await o.b.close(); }
}
// saved with blanks: one in use (hpD), one of another pile type (OD)
{ const o = await openPile({ ...SETS.hpile.cfg, hpD: null, OD: null }), p = o.p;
  try { const s = await st(p); assert.match(s.sum, /INPUT NEEDED/); assert.ok(/Depth d is blank/.test(await p.textContent('body')));
    assert.match(await p.textContent('.pd-notes'), /does not need were set to their defaults: Pile section › Casing OD = \d/); ok('saved project: a blank in use stays blank; one that is not needed takes its default and is named'); }
  finally { await o.b.close(); } }
console.log(`${n} checks passed`);
