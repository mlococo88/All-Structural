#!/usr/bin/env node
// Home page (tools.html, SPLA, 2026-12-28), headless Chromium: the compact index, the recent projects and the pending-log window.
//   1. every tool link and every pending log named on the page exists (a log without a tool on the page is noted)
//   2. the filter; nothing is asked from the network and nothing is written until a log is opened
//   3. recent projects: the last four saved or opened over all apps, newest first, each opening its app; a name holding HTML is shown as text
//   4. pending log: from file:// it is read from GitHub's main branch, from a website beside the page; without internet a message and a link;
//      headings, nested lists, bold, code and links are shown; HTML in a log is shown as text; an empty log says so
//   5. every log of the repository is opened; one not drawn with all its items is noted
//   6. 390 px: no sideways scroll, page and window; no console error
// node tests/smoke/home-page.mjs [--shots <dir>]
import fs from 'fs';
import http from 'http';
import path from 'path';
import { REPO, openPage } from '../lib.mjs';
const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
let failed = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) failed++; };
const RAW = 'https://raw.githubusercontent.com/mlococo88/All-Structural/main/';
const RETIRED = ['ACI Rebar Development Length', 'Concrete Beam ASD'], NOTLOGS = ['README', 'OVERNIGHT-2026-12-08', 'family-tree'];

const day = 864e5, now = Date.now(), iso = t => new Date(t).toISOString(), y = now - day, old = Date.UTC(2020, 4, 6, 16);
const seed = {
  'sbd_projects_v1': JSON.stringify({ 'Beam <b>one</b>': { t: now - 1000, d: {} }, 'Beam old': { t: old, d: {} } }),
  'crane.projects.v1': JSON.stringify({ 'Pick 1': { savedAt: iso(y), name: 'Pick 1' } }),
  'tbc_projects_v1': JSON.stringify({ 'Joist': { t: now - 40 * day, d: {} }, 'Rafter': { t: now - 41 * day, d: {} } }),
  'susbridge.v1.projects': JSON.stringify({ 'Foot bridge': { savedAt: iso(now - 1500), model: {} } }),
  'sfd_projects': JSON.stringify({ 'No date': {}, 'Opened': {} }),
  'bridgeSuite.v1.projectsUI.spread-footing.start': JSON.stringify({ v: 1, recent: [{ n: 'Opened', t: now - 2000 }, { n: 'Deleted', t: now }] })
};
const { b, ctx, p, errs } = await openPage(path.join(REPO, 'tools.html'), { vw: 1280, vh: 900 });
const reqs = []; ctx.on('request', r => { if (!/^(file|data|about|blob):/.test(r.url())) reqs.push(r.url()); });
await p.evaluate(s => { for (const k in s) localStorage.setItem(k, s[k]); }, seed); await p.reload(); await p.waitForTimeout(500);
const snap = () => p.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]))), before = await snap();

// 1. links and logs
const cards = await p.evaluate(() => [...document.querySelectorAll('.row')].map(r => ({ name: r.querySelector('.name').textContent, href: r.querySelector('a').getAttribute('href'), log: r.querySelector('.plB')?.dataset.log || null })));
const local = (await p.evaluate(() => [...document.querySelectorAll('main a, footer a')].map(a => a.getAttribute('href')))).filter(h => !/^https:/.test(h)).map(h => decodeURIComponent(h.replace(/#.*/, '')));
ok(cards.length >= 28 && local.every(f => fs.existsSync(path.join(REPO, f))), `${cards.length} tools; every link opens a file of the repository` + local.filter(f => !fs.existsSync(path.join(REPO, f))).join(', '));
const files = fs.readdirSync(path.join(REPO, 'pending')).filter(f => f.endsWith('.md')).map(f => f.slice(0, -3)), named = cards.map(c => c.log).filter(Boolean);
ok(named.every(n => files.includes(n)) && new Set(named).size === named.length, `${named.length} pending logs on the page, each a file in pending/`);
const missing = files.filter(f => !named.includes(f) && !RETIRED.includes(f) && !NOTLOGS.includes(f));
console.log(missing.length ? '  note a pending log without a tool on the page: ' + missing.join(', ') : '  ok   every pending log has its tool on the page');   // a note: a new log must not fail another PR's run
ok(await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some(f => /Overpass/.test(f.family) && f.status === 'loaded'); }), 'the typeface is loaded from the repository (fonts/overpass-latin.woff2; its license: overpass-OFL.txt)');

// 2. filter
const shown = () => p.evaluate(() => [...document.querySelectorAll('.row')].filter(r => r.offsetParent).map(r => r.querySelector('.name').textContent));
await p.fill('#q', 'rebar'); ok((await shown()).join() === 'Concrete Beam Design Suite', 'filter "rebar": ' + (await shown()).join());
await p.fill('#q', 'load rating'); ok((await shown()).length === 3, 'filter by group name: ' + (await shown()).join());
await p.fill('#q', 'zzz'); ok(!(await shown()).length && await p.isVisible('#none'), 'filter with no match: a message');
await p.fill('#q', ''); ok((await shown()).length === cards.length && !await p.isVisible('#none'), 'filter cleared: every tool');

// 3. recent projects
const rec = await p.evaluate(() => [...document.querySelectorAll('#recent a')].map(a => [a.querySelector('b').textContent, a.querySelector('span').textContent, a.getAttribute('href'), a.target]));
const older = await (async () => { const k = ['sbd_projects_v1', 'susbridge.v1.projects', 'sfd_projects', 'crane.projects.v1']; await p.evaluate(k => k.forEach(x => localStorage.removeItem(x)), k); await p.reload(); await p.waitForTimeout(300);
  const t = await p.textContent('#recent a span'); await p.evaluate(s => { for (const x in s) localStorage.setItem(x, s[x]); }, seed); await p.reload(); await p.waitForTimeout(300); return t; })();   // the oldest: a date, the app's name as on its row
const wd = new Date(now - 40 * day), md = wd.toLocaleDateString('en-US', wd.getFullYear() === new Date().getFullYear() ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });
ok(JSON.stringify(rec.map(r => r[0])) === JSON.stringify(['Beam <b>one</b>', 'Foot bridge', 'Opened', 'Pick 1']), 'recent: the last four saved or opened, newest first; a name holding HTML is text: ' + rec.map(r => r[0]).join(' | '));
ok(rec[0][1] === 'Steel Beam Design, today' && rec[1][1] === 'Suspension Bridge, today' && rec[2][1] === 'Shallow Foundation Design, today' && rec[3][1] === 'Crane Pick Analyzer, yesterday' && older === 'Timber Beam Check, ' + md, 'recent: app and day: ' + rec.map(r => r[1]).join(' | '));
ok(rec[3][2] === 'apps/crane-pick/index.html' && rec.every(r => r[3] === '_blank'), 'recent: a click opens the app in a new tab');
ok(!await p.isVisible('#spOut'), 'the saved-projects panel is closed');
await p.click('#spAll'); await p.waitForTimeout(150); ok(await p.isVisible('#spOut') && await p.getAttribute('#spAll', 'aria-expanded') === 'true', '"All saved projects" opens the panel');
await p.click('#spAll'); await p.waitForTimeout(150); ok(!await p.isVisible('#spOut'), 'and closes it');
if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'home-1280.png'), fullPage: true });
ok(!reqs.length && before === await snap(), 'nothing asked from the network, nothing written to storage');

// 4. pending logs, file://: from GitHub (answered here from the working tree)
let mode = 'ok';
const EVIL = '# Pending: x\n\nOpen items, decisions for the engineer. Rules and format: [README.md](README.md).\n\n## Open\n\n- a <img src=x onerror="window.hit=1"> **b** `c <i>` [d](https://example.com/e_(f)) [g](javascript:hit) [h](../HANDOFF.md)\n  - in\n    1. deep\n- L<sub>mid</sub>\n\n## Empty\n\n<!-- note -->\n';
await ctx.route(RAW + '**', r => { const f = decodeURIComponent(r.request().url().slice(RAW.length).split('?')[0]);
  if (mode === 'off') return r.abort(); if (mode !== 'ok') return r.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', headers: { 'access-control-allow-origin': '*' }, body: mode });
  return r.fulfill({ status: 200, contentType: 'text/plain; charset=utf-8', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(REPO, f), 'utf8') }); });
const drawn = pg => pg.waitForFunction(() => !/^Loading/.test(document.getElementById('plBody').textContent), null, { timeout: 8000 });
const n0 = errs.length;
mode = 'off'; await p.click('.plB[data-log="Timber Beam Check"]'); await drawn(p);
ok(/could not be loaded/.test(await p.textContent('#plBody')) && (await p.getAttribute('#plBody a', 'href')).endsWith('/blob/main/pending/Timber%20Beam%20Check.md'), 'without internet: a message and the link to GitHub');
ok(errs.slice(n0).every(e => /ERR_FAILED|Failed to load/.test(e)), 'without internet: no script error'); errs.length = n0;
mode = EVIL; await p.selectOption('#plSel', 'crane-pick'); await drawn(p);
const h = await p.evaluate(() => { const B = document.getElementById('plBody'); return { hit: window.hit, img: B.querySelectorAll('img, i').length, t: B.textContent, h3: [...B.querySelectorAll('h3')].map(x => x.textContent), a: [...B.querySelectorAll('a')].map(x => x.getAttribute('href')), b: B.querySelector('b').textContent, c: B.querySelector('code').textContent, deep: !!B.querySelector('ul > li > ul > li > ol > li'), sub: B.querySelector('sub').textContent }; });
ok(!h.hit && !h.img && h.t.includes('<img src=x'), 'HTML in a log is shown as text');
ok(h.b === 'b' && h.c === 'c <i>' && h.sub === 'mid' && h.deep && h.h3.join() === 'Open', 'bold, code, subscript and nested lists; a heading with nothing under it is left out');
ok(h.a[0] === 'https://example.com/e_(f)' && h.a[1].endsWith('/blob/main/HANDOFF.md') && !h.a.some(x => /^javascript/i.test(x)), 'links: ' + h.a.join(' '));
mode = '# Pending: y\n\nOpen items, decisions for the engineer. Rules.\n\n## Open\n\n## Notes from other chats\n\n<!-- x -->\n'; await p.selectOption('#plSel', 'garage-asset'); await drawn(p);
ok(/Nothing is open for this tool/.test(await p.textContent('#plBody')), 'an empty log says so');

// 5. every log of the repository
mode = 'ok'; await p.reload(); await p.click('#plAll');
ok(await p.evaluate(() => document.querySelectorAll('.plL button').length) === named.length + 1, '"Pending logs" lists every tool and the items for all tools');
const bad = [];
for (const id of [...named, '*']) {
  await p.selectOption('#plSel', id); await drawn(p);
  const src = fs.readFileSync(path.join(REPO, id === '*' ? 'PENDING.md' : `pending/${id}.md`), 'utf8').replace(/<!--[\s\S]*?-->/g, ''), items = (src.match(/^\s*([-*]|\d+\.)\s+/gm) || []).length;
  const r = await p.evaluate(() => ({ li: document.querySelectorAll('#plBody li').length, raw: /\*\*|`|\u0001/.test([...document.querySelectorAll('#plBody *')].filter(e => e.tagName !== 'CODE').flatMap(e => [...e.childNodes]).filter(n => n.nodeType === 3).map(n => n.data).join(' ')) }));
  if (r.li !== items) bad.push(`${id}: ${r.li} of ${items} items`); if (r.raw) bad.push(`${id}: ** or \` left in the text`);
}
console.log(bad.length ? '  note ' + bad.join('; ') : `  ok   all ${named.length + 1} logs drawn with every item`);   // a note: the logs are written by every chat
if (SHOTS) { await p.selectOption('#plSel', 'BasePlateAnchorDesigner'); await drawn(p); await p.screenshot({ path: path.join(SHOTS, 'home-log-1280.png') }); }

// 6. phone width
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
ok(await p.evaluate(() => { const B = document.getElementById('plBody'), D = document.getElementById('plog').getBoundingClientRect(); return B.scrollWidth <= B.clientWidth && D.left >= 0 && D.right <= 390; }), '390 px: the log fits the window');
if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'home-log-390.png') });
await p.click('#plX'); ok(!await p.evaluate(() => document.getElementById('plog').open), 'Close closes the window');
ok(await p.evaluate(() => document.documentElement.scrollWidth <= 390), '390 px: no sideways scroll');
if (SHOTS) { await p.screenshot({ path: path.join(SHOTS, 'home-390.png'), fullPage: true }); await p.emulateMedia({ colorScheme: 'dark' }); await p.setViewportSize({ width: 1280, height: 900 }); await p.screenshot({ path: path.join(SHOTS, 'home-dark.png'), fullPage: true }); }
ok(before === await snap(), 'nothing written to storage by any of this');
ok(!errs.length, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
await b.close();

// from a website: the file beside the page (openPage blocks the network, so a plain browser page here)
const srv = http.createServer((q, r) => { const f = path.join(REPO, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(REPO) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : f.endsWith('.woff2') ? 'font/woff2' : 'text/plain; charset=utf-8' }); r.end(fs.readFileSync(f)); });
await new Promise(res => srv.listen(0, '127.0.0.1', res));
const w = await openPage(path.join(REPO, 'tools.html'), { vw: 1280, vh: 900 }), base = `http://127.0.0.1:${srv.address().port}/`;
await w.ctx.unrouteAll({ behavior: 'ignoreErrors' }); const wr = []; w.ctx.on('request', r => wr.push(r.url()));
await w.p.goto(base + 'tools.html'); await w.p.click('.plB[data-log="Gusset Plate Rating"]'); await drawn(w.p);
ok(/Questions for the engineer/.test(await w.p.textContent('#plBody')) && wr.every(u => u.startsWith(base)) && wr.some(u => u.endsWith('/pending/Gusset%20Plate%20Rating.md')), 'from a website: the log is read beside the page, no other host');
await w.b.close(); srv.close();
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS'); process.exit(failed ? 1 : 0);
