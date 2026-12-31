#!/usr/bin/env node
// "Pile Designer.html" is a redirect page to apps/pile-designer/index.html (PDFA, 2026-12-31): ?query and #hash kept, the app finds the saved inputs and
// project library; and where each file has its own storage (Firefox, Safari from file://; here a browser naming itself so) the old designs are offered as
// .json files that the app's Import JSON reads.
//   node tests/smoke/pile-redirect.mjs
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { REPO, loadPlaywright, chromiumPath, CHROMIUM_ARGS } from '../lib.mjs';
import { openPile } from './pile-group-uplift.mjs';

const OLD = pathToFileURL(path.join(REPO, 'Pile Designer.html')).href, APP = pathToFileURL(path.join(REPO, 'apps/pile-designer/index.html')).href;
const REC = { id: 'p_1', name: 'Pier 3 / piles', inputs: { pileType: 'micropile', pdaRev: 11, STL: 77, projName: 'Pier 3' }, lpile: null, updatedAt: '2026-12-01T00:00:00.000Z' };
const put = rec => new Promise((res, rej) => { const q = indexedDB.open('micropile_lrfd_db', 1); q.onupgradeneeded = () => q.result.createObjectStore('projects', { keyPath: 'id' }).createIndex('updatedAt', 'updatedAt');
  q.onerror = () => rej(q.error); q.onsuccess = () => { const t = q.result.transaction('projects', 'readwrite'); t.objectStore('projects').put(rec); t.oncomplete = () => { q.result.close(); res(); }; }; });
const o = await openPile({ pileType: 'micropile', pdaRev: 11, STL: 55 }), p = o.p;
try {
  await p.evaluate(put, REC);
  await p.goto(OLD + '?a=1#b'); await p.waitForURL(APP + '?a=1#b', { timeout: 60000 });
  await p.waitForFunction(() => typeof PDLIB !== 'undefined' && PDLIB.recs().length, null, { timeout: 60000 });
  assert.equal(await p.evaluate(() => PDLIB.recs()[0].name), REC.name); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('micropile_lrfd_inputs_v1')).STL), 55);
  console.log('ok  the old address opens the app, with its saved inputs and project library');
} finally { await o.b.close(); }

const { chromium } = await loadPlaywright(), b = await chromium.launch({ executablePath: chromiumPath(), args: CHROMIUM_ARGS });
try {
  const ctx = await b.newContext({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', acceptDownloads: true }); await ctx.route(/^https?:/, r => r.abort());
  const q = await ctx.newPage(); await q.goto(OLD); await q.waitForURL(APP); console.log('ok  own storage per file, nothing saved: forwards');
  await q.goto(pathToFileURL(path.join(REPO, 'tests/README.md')).href);   // a page with no scripts, same (Chromium) storage
  await q.evaluate(put, REC); await q.evaluate(() => localStorage.setItem('micropile_lrfd_inputs_v1', '{"pileType":"micropile","STL":55}'));
  await q.goto(OLD); await q.waitForSelector('#list button'); assert.equal(q.url(), OLD);
  assert.deepEqual(await q.$$eval('#list li', x => x.map(l => l.textContent)), ['Download Last design on screen', 'Download ' + REC.name]);
  const [d] = await Promise.all([q.waitForEvent('download'), q.click('#list li:nth-child(2) button')]), j = JSON.parse(fs.readFileSync(await d.path(), 'utf8'));
  assert.equal(d.suggestedFilename(), 'Pier_3_piles.json'); assert.deepEqual(j, { _type: 'micropile_lrfd_project', _version: 1, inputs: REC.inputs, lpile: null });
  assert.equal(await q.getAttribute('#go', 'href'), 'apps/pile-designer/index.html');
  console.log('ok  own storage per file, designs saved: offered as .json files, nothing forwarded');
} finally { await b.close(); }
