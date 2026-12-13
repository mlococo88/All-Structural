// Helper module (not a smoke by itself: running it does nothing): the browser check of a tool's output pop-out windows (OPOP,
// shared/popout.js), used by tests/smoke/<tool>-popout.mjs. Headless Chromium (tests/lib.mjs openPage):
//   1. every output tab (cfg.tabs) is followed by its arrow (button.spPopBtn, data-sppop = the tab's key), at least cfg.min of them;
//   2. the arrow of cfg.tab opens <page>?popout=<tab> in a new window: html.spPop, cfg.hide hidden, the "Results window (read only)"
//      banner, the title "<label> — <tool> (results window)", that tab shown (cfg.shown(key) in the window);
//   3. the window writes nothing to localStorage (a counter on the browser's own Storage methods, installed before the page's scripts,
//      counts every real setItem / removeItem / clear on localStorage made by the window: 0, also after it followed a change);
//   4. an input change in the main window (cfg.edit(p)) reloads the window (the storage event), and cfg.out's text changes there;
//   5. no console error and no dialog in either window.
import assert from 'assert/strict';
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

export async function checkPopout(cfg) {
  const t0 = Date.now();
  const { b, p, errs, dialogs } = await openPage(path.join(REPO, cfg.file), { vw: cfg.vw || 1440, vh: cfg.vh || 1000, ls: cfg.ls });
  const wDialogs = [];
  try {
    await p.waitForFunction(() => !!window.SharedPopout, null, { timeout: 60000 });
    if (cfg.ready) await p.waitForSelector(cfg.ready, { timeout: 120000 });
    await p.waitForTimeout(cfg.settle || 1500);
    // 1
    const pairs = await p.$$eval(cfg.tabs, (ts, keyAttr) => ts.map(t => {
      const k = keyAttr ? t.getAttribute(keyAttr) : t.dataset.tab, a = t.nextElementSibling;
      const shown = !t.hidden && getComputedStyle(t).display !== 'none';
      return { k, shown, ok: !!a && a.classList.contains('spPopBtn') && a.dataset.sppop === k && (a.hidden === !shown) };
    }), cfg.keyAttr || null);
    assert.ok(pairs.length >= (cfg.min || 1), `at least ${cfg.min || 1} output tabs (${pairs.length})`);
    assert.deepEqual(pairs.filter(x => !x.ok).map(x => x.k), [], 'an arrow after every output tab');
    await p.context().addInitScript(() => {   // the window's real localStorage writes, counted under shared/popout.js's guard
      if (!/[?&]popout=/.test(location.search)) return;
      const P = Storage.prototype; window.__lsWrites = [];
      for (const m of ['setItem', 'removeItem', 'clear']) { const f = P[m]; P[m] = function (...a) { if (this === window.localStorage) window.__lsWrites.push(m + ' ' + String(a[0])); return f.apply(this, a); }; }
    });
    // 2
    const [w] = await Promise.all([p.context().waitForEvent('page'), p.click(`button.spPopBtn[data-sppop="${cfg.tab}"]`)]);
    w.on('console', m => { if (m.type() === 'error') errs.push('[popout] ' + m.text().slice(0, 300)); });
    w.on('pageerror', e => errs.push('[popout] pageerror: ' + e.message.slice(0, 300)));
    w.on('dialog', async d => { wDialogs.push(d.message().slice(0, 300)); await d.accept(); });
    await w.waitForLoadState('load'); await w.waitForSelector('#spPopBar', { timeout: 120000 });
    assert.match(w.url(), new RegExp(`\\?popout=${cfg.tab}$`));
    assert.equal(await w.evaluate(() => document.documentElement.classList.contains('spPop')), true);
    for (const s of cfg.hide || []) assert.equal(await w.$eval(s, e => getComputedStyle(e).display), 'none', s + ' hidden in the window');
    assert.match(await w.$eval('#spPopBar', e => e.textContent), /Results window \(read only\)/);
    if (cfg.title) assert.match(await w.title(), cfg.title);
    assert.match(await w.title(), / \(results window\)$/);
    if (cfg.shown) await w.waitForFunction(cfg.shown, cfg.tab, { timeout: 60000 });
    assert.equal(await w.$$eval('button.spPopBtn', a => a.filter(x => getComputedStyle(x).display !== 'none').length), 0, 'no arrows in the window');
    if (cfg.out) await w.waitForFunction(s => { const e = document.querySelector(s); return e && e.innerText.trim().length > 20; }, cfg.out, { timeout: 120000 });
    await w.waitForTimeout(cfg.settle || 1500);
    // 3
    assert.deepEqual(await w.evaluate(() => window.__lsWrites), [], 'the window wrote nothing to localStorage');
    // 4
    const out0 = cfg.out ? await w.$eval(cfg.out, e => e.innerText) : null;
    const reload = w.waitForEvent('load', { timeout: 60000 });
    await cfg.edit(p);
    await reload; await w.waitForSelector('#spPopBar', { timeout: 120000 });
    if (cfg.shown) await w.waitForFunction(cfg.shown, cfg.tab, { timeout: 60000 });
    if (cfg.out) await w.waitForFunction(([s, o]) => { const e = document.querySelector(s); return e && e.innerText !== o && e.innerText.trim().length > 20; }, [cfg.out, out0], { timeout: 120000 });
    assert.deepEqual(await w.evaluate(() => window.__lsWrites), [], 'the window wrote nothing to localStorage (after following)');
    if (cfg.after) await cfg.after(w, p);
    // 5
    assert.deepEqual(errs, [], 'console errors');
    assert.deepEqual([...dialogs, ...wDialogs], [], 'dialogs');
    console.log(`ok  ${cfg.file}: ${pairs.length} output arrows; the "${cfg.tab}" window is results only, writes nothing, follows an input change; 0 console errors (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  } finally { await b.close(); }
}
