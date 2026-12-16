#!/usr/bin/env node
// Browser smoke test of LGSYNC (2026-12-16): apps/steel-bridge/index.html with a new project (two girder types, SBDModel.newProject), headless Chromium (tests/lib.mjs openPage).
// The Loads & LLDF tab's Girder select and the girder bar's "Girder type … on line …" are one choice:
//   1. the tab opens on the bar's line; 2. picking a line on the tab moves the bar to that line (and to a type on it);
//   3. changing the bar's line moves the tab's Girder select; 0 console errors.
//   node tests/smoke/steel-bridge-loads-lgsync.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/steel-bridge/index.html');
const { b, p, errs } = await openPage(FILE, { vw: 1400, vh: 1000 });
try {
  await p.waitForSelector('#tabBar [data-otab="loads"]');
  await p.click('#tabBar [data-otab="loads"]'); await p.waitForSelector('#out #o_lg', { timeout: 120000 });
  const st = () => p.evaluate(() => ({ lg: document.getElementById('o_lg').value, ln: document.getElementById('o_ln') && document.getElementById('o_ln').value,
    gt: document.getElementById('o_gt') && document.getElementById('o_gt').value, n: document.getElementById('o_lg').options.length }));
  const s0 = await st();
  assert.ok(s0.ln != null, 'the girder bar is shown on the Loads tab');
  assert.equal(s0.lg, s0.ln, 'the tab opens on the bar\'s line');
  for (let k = 0; k < s0.n; k++) {   // every line: the bar follows
    await p.selectOption('#o_lg', String(k)); await p.waitForFunction(v => document.getElementById('o_lg') && document.getElementById('o_lg').value === v, String(k), { timeout: 120000 });
    const s = await st(); console.log(`  G${k + 1}: tab ${+s.lg + 1}, bar type ${s.gt} on line ${+s.ln + 1}`);
    if (!(await p.$('#ld-lgfree'))) assert.equal(s.ln, String(k), `line G${k + 1}: the bar follows the tab`);
  }
  // the bar's line moves the tab
  const opts = await p.evaluate(() => [...document.getElementById('o_ln').options].map(o => o.value));
  const cur = (await st()).ln, other = opts.find(v => v !== cur);   // another line of the bar's type
  await p.selectOption('#o_ln', other); await p.waitForFunction(v => document.getElementById('o_lg') && document.getElementById('o_lg').value === v, other, { timeout: 120000 });
  assert.equal((await st()).lg, other, 'the tab follows the bar');
  assert.deepEqual(errs, [], 'console errors');
} finally { await b.close(); }
console.log('ok steel-bridge-loads-lgsync');
