// Helper module (not a smoke by itself: running it does nothing): the browser check of a tool's output pop-out windows (OPOP,
// shared/popout.js), used by tests/smoke/<tool>-popout.mjs. Headless Chromium (tests/lib.mjs openPage):
//   1. every output tab (cfg.tabs) is followed by its arrow (span.spPopBtn, data-sppop = the tab's key), at least cfg.min of them;
//   2. the arrow of cfg.tab opens <page>?popout=<tab> in a new window: html.spPop, cfg.hide hidden, the "Results window (read only)"
//      banner, the title "<label> — <tool> (results window)", that tab shown (cfg.shown(key) in the window);
//      OPOP3 (2026-12-23, "I just want to see that tab"): ownTab(): the tab bar hidden, nothing visible beside the tab's page cfg.page
//      (default cfg.out) but the banner, fixed notices and cfg.also, the page at least 90 % of the window's width; another tab shown as the
//      tool's links do (cfg.go() in the window, default a click on another tab): "← Back to <its tab>" in view; Back: its own tab at the
//      scroll it had, no button; then another tab again before 4: the follow returns to the window's own tab;
//   3. the window writes nothing to localStorage (a counter on the browser's own Storage methods, installed before the page's scripts,
//      counts every real setItem / removeItem / clear on localStorage made by the window: 0, also after it followed a change);
//   4. a change in the main window reloads the window (the storage event) and the window reads the main window's new value of the
//      tool's key cfg.key: the change is cfg.edit(p) (an input edit or a tab click in the main window), else cfg.key rewritten with a
//      marker field; with cfg.edit and cfg.changes, cfg.out's text must change (Spread Footing: a footing width);
//      cfg.draws { tab: selector }: the window of each of these tabs draws the selector's element by itself;
//   5. no console error and no dialog in either window.
import assert from 'assert/strict';
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

/* what is visible beside `page`: the visible, not fixed siblings of it and of each of its parents */
const beside = ([page, also]) => {
  const out = [], pane = document.querySelector(page); if (!pane) return ['no ' + page];
  for (let e = pane; e && e !== document.body; e = e.parentElement) for (const x of e.parentElement.children) {
    const s = getComputedStyle(x); if (x === e || s.display === 'none' || s.visibility === 'hidden' || s.position === 'fixed' || !x.offsetHeight || x.matches(also)) continue;
    out.push(x.tagName.toLowerCase() + (x.id ? '#' + x.id : '.' + x.className) + ' "' + x.innerText.trim().slice(0, 40) + '"');
  }
  return out;
};
const scroller = page => { for (let e = document.querySelector(page); e; e = e.parentElement) { const r = e === document.documentElement, o = getComputedStyle(e).overflowY; if (e.scrollHeight > e.clientHeight + 60 && (r || o === 'auto' || o === 'scroll')) return e; } return null; };
export async function ownTab(w, cfg) {
  const page = cfg.page || cfg.out, line = cfg.line || '#spPopBar', btn = cfg.back || '#spPopBack';
  const top = v => w.evaluate(([f, p, v]) => { const e = (0, eval)('(' + f + ')')(p); if (!e) return null; if (v != null) e.scrollTop = v; return e.scrollTop; }, [scroller.toString(), page, v]);
  /* a click on a link of the tab, in the same instant as the last scroll (y): the scroll event is not sent yet (a busy window) */
  const go = async y => {
    await w.evaluate(([f, p, y, g, s, at, k]) => {
      const e = (0, eval)('(' + f + ')')(p), a = document.createElement('span'); if (e && y != null) e.scrollTop = y;
      a.onclick = () => { if (g) (0, eval)('(' + g + ')')(); else [...document.querySelectorAll(s)].find(t => t.getAttribute(at) !== k && !t.hidden && t.style.display !== 'none').click(); };
      document.body.append(a); a.click(); a.remove();
    }, [scroller.toString(), page, y, cfg.go ? cfg.go.toString() : null, cfg.tabs, cfg.keyAttr || 'data-tab', (cfg.keyPrefix || '') + cfg.tab]);
    await w.waitForSelector(btn, { timeout: 60000 });
  };
  assert.deepEqual(await w.evaluate(beside, [page, [line, ...(cfg.also || [])].join(',')]), [], 'only the tab in the window');
  assert.equal(await w.$$eval(cfg.tabs, a => a.filter(t => t.offsetHeight > 0).length), 0, 'no tab bar in the window');
  const [pw, ww] = await w.$eval(page, e => [e.getBoundingClientRect().width, window.innerWidth]);
  assert.ok(pw >= 0.9 * ww, `the tab ${Math.round(pw)} px wide in a ${ww} px window`);
  assert.equal(await w.$$eval(btn, a => a.length), 0, 'no Back button on its own tab');
  const y0 = await top(20), y = y0 == null ? null : 40; await w.waitForTimeout(300);
  await go(y); assert.equal(await w.evaluate(cfg.shown, cfg.tab), false, 'another tab shown');
  assert.match(await w.$eval(btn, e => e.textContent), /^\u2190 Back to \S/);
  await w.waitForTimeout(900);   // the link's own scrolling
  assert.ok(await w.$eval(btn, e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }), 'the Back button in view');
  await w.click(btn); await w.waitForFunction(cfg.shown, cfg.tab, { timeout: 60000 });
  assert.equal(await w.$$eval(btn, a => a.length), 0, 'no Back button after Back');
  if (y != null) await w.waitForFunction(([f, p, y]) => { const e = (0, eval)('(' + f + ')')(p); return e && Math.abs(e.scrollTop - y) <= 3; }, [scroller.toString(), page, y], { timeout: 30000 });
  return go;
}

export async function checkPopout(cfg) {
  const t0 = Date.now();
  const { b, p, errs, dialogs } = await openPage(path.join(REPO, cfg.file), { vw: cfg.vw || 1440, vh: cfg.vh || 1000, ls: cfg.ls, userAccess: true });
  const wDialogs = [];
  try {
    await p.waitForFunction(() => !!window.SharedPopout, null, { timeout: 60000 });
    if (cfg.ready) await p.waitForSelector(cfg.ready, { timeout: 120000 });
    await p.waitForTimeout(cfg.settle || 1500);
    // 1
    const pairs = await p.$$eval(cfg.tabs, (ts, [keyAttr, pre]) => ts.map(t => {
      const k = (keyAttr ? t.getAttribute(keyAttr) : t.dataset.tab).slice((pre || '').length), a = t.nextElementSibling;
      const shown = !t.hidden && getComputedStyle(t).display !== 'none';
      return { k, shown, ok: !!a && a.classList.contains('spPopBtn') && a.dataset.sppop === k && (a.hidden === !shown) };
    }), [cfg.keyAttr || null, cfg.keyPrefix || '']);   // the tab's key: data-tab, or cfg.keyAttr without cfg.keyPrefix
    assert.ok(pairs.length >= (cfg.min || 1), `at least ${cfg.min || 1} output tabs (${pairs.length})`);
    assert.deepEqual(pairs.filter(x => !x.ok).map(x => x.k), [], 'an arrow after every output tab');
    await p.context().addInitScript(() => {   // the window's real localStorage writes, counted under shared/popout.js's guard
      if (!/[?&]popout=/.test(location.search)) return;
      const P = Storage.prototype; window.__lsWrites = [];
      for (const m of ['setItem', 'removeItem', 'clear']) { const f = P[m]; P[m] = function (...a) { if (this === window.localStorage) window.__lsWrites.push(m + ' ' + String(a[0])); return f.apply(this, a); }; }
      const g = P.getItem; window.__lsReads = {};   // the first real value the window read of each key
      P.getItem = function (k) { const v = g.call(this, k); if (this === window.localStorage && !(k in window.__lsReads)) window.__lsReads[k] = v; return v; };
    });
    // 2
    const [w] = await Promise.all([p.context().waitForEvent('page'), p.click(`span.spPopBtn[data-sppop="${cfg.tab}"]`)]);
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
    assert.equal(await w.$$eval('span.spPopBtn', a => a.filter(x => getComputedStyle(x).display !== 'none').length), 0, 'no arrows in the window');
    if (cfg.out) await w.waitForFunction(s => { const e = document.querySelector(s); return e && e.innerText.trim().length > 20; }, cfg.out, { timeout: 120000 });
    await w.waitForTimeout(cfg.settle || 1500);
    const out0 = cfg.out ? await w.$eval(cfg.out, e => e.innerText) : null, away = await ownTab(w, cfg); await away();
    // 3
    assert.deepEqual(await w.evaluate(() => window.__lsWrites), [], 'the window wrote nothing to localStorage');
    // 4
    const reload = w.waitForEvent('load', { timeout: 60000 });
    reload.catch(() => {});   // a failure before it is awaited is reported as itself
    if (cfg.edit) await cfg.edit(p);
    else await p.evaluate(k => {   // no cfg.edit: the tool's own key cfg.key rewritten by the main window (a marker field added to its JSON)
      const v = localStorage.getItem(k); if (v == null) throw new Error('no ' + k + ' in the main window');
      const o = JSON.parse(v); o.__popoutSmoke = Date.now(); localStorage.setItem(k, JSON.stringify(o));
    }, cfg.key);
    await reload; await w.waitForSelector('#spPopBar', { timeout: 120000 });
    if (cfg.shown) await w.waitForFunction(cfg.shown, cfg.tab, { timeout: 60000 });
    assert.equal(await w.$$eval('#spPopBack', a => a.length), 0, 'the follow returns to its own tab');
    if (cfg.key) assert.equal(await w.evaluate(k => window.__lsReads[k], cfg.key), await p.evaluate(k => localStorage.getItem(k), cfg.key), 'the reloaded window read the main window\'s new value of ' + cfg.key);
    if (cfg.out && cfg.changes) await w.waitForFunction(([s, o]) => { const e = document.querySelector(s); return e && e.innerText !== o && e.innerText.trim().length > 20; }, [cfg.out, out0], { timeout: 120000 });
    else if (cfg.out) await w.waitForFunction(s => { const e = document.querySelector(s); return e && e.innerText.trim().length > 20; }, cfg.out, { timeout: 120000 });
    assert.deepEqual(await w.evaluate(() => window.__lsWrites), [], 'the window wrote nothing to localStorage (after following)');
    if (cfg.draws) for (const [k, s] of Object.entries(cfg.draws)) {   // { tab: selector }: that tab's window draws it by itself (a tab drawn by a later script of the page was empty until 2026-12-23)
      await w.goto(w.url().replace(/popout=.*$/, 'popout=' + k)); await w.waitForSelector(s, { timeout: 30000 });
    }
    if (cfg.after) await cfg.after(w, p);
    // 5
    assert.deepEqual(errs.filter(e => !(cfg.errOk && cfg.errOk.test(e))), [], 'console errors');   // cfg.errOk: a CDN the smokes do not serve (Tailwind: Pile Designer)
    assert.deepEqual([...dialogs, ...wDialogs], [], 'dialogs');
    console.log(`ok  ${cfg.file}: ${pairs.length} output arrows; the "${cfg.tab}" window shows its own tab only, writes nothing, follows an input change; 0 console errors (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  } finally { await b.close(); }
}
