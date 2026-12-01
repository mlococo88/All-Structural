#!/usr/bin/env node
// Engine test runner: imports every tests/engine/*.test.mjs (or the files whose
// names contain an argument), runs the tests they register, exits 1 on failure.
//   node tests/engine/run.mjs
//   node tests/engine/run.mjs moving-load
//   node tests/engine/run.mjs legacy.test.mjs        (a full file name, ending .test.mjs, is that file only: not psbridge-legacy.test.mjs)
//   node tests/engine/run.mjs $(node tests/engine/affected.mjs)   (the files a branch's changes affect; see affected.mjs)
//   QUICK=1 node tests/engine/run.mjs ...   quick mode: a heavy test registered with { quick: 'skip' } is skipped ("skipped (quick)"),
//                                           one with { quick: fn } runs its smaller version. Full mode (no QUICK) runs every test in full.
//   Each test line ends with its time in seconds.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { tests, QUICK } from './harness.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const filt = process.argv.slice(2);
const files = fs.readdirSync(dir).filter(f => f.endsWith('.test.mjs'))
  .filter(f => !filt.length || filt.some(x => x.endsWith('.test.mjs') ? f === x : f.includes(x))).sort();
let pass = 0, fail = 0, skip = 0;
const t00 = Date.now(), secs = t0 => `(${((Date.now() - t0) / 1000).toFixed(1)} s)`;
if (QUICK) console.log('QUICK=1: quick mode (heavy tests skipped or run smaller; a full run is node tests/engine/run.mjs without QUICK)');
for (const f of files) {
  const start = tests.length, tf = Date.now();
  await import(pathToFileURL(path.join(dir, f)).href);
  if (Date.now() - tf >= 1000) console.log(`  load ${f} ${secs(tf)}`);
  for (const t of tests.slice(start)) {
    if (QUICK && t.quick === 'skip') { skip++; console.log(`  skip ${f} :: ${t.name}  skipped (quick)`); continue; }
    const small = QUICK && typeof t.quick === 'function', t0 = Date.now();
    try { await (small ? t.quick : t.fn)(); pass++; console.log(`  ok   ${f} :: ${t.name}${small ? '  [quick version]' : ''} ${secs(t0)}`); }
    catch (e) {
      fail++;
      console.log(`  FAIL ${f} :: ${t.name}${small ? '  [quick version]' : ''} ${secs(t0)}\n       ${String((e && e.stack) || e).split('\n').slice(0, 8).join('\n       ')}`);
    }
  }
}
// the summary stays the last line and starts "N file(s), X passed, Y failed" (scripts read it)
console.log(`\n${files.length} file(s), ${pass} passed, ${fail} failed${QUICK ? `, ${skip} skipped (quick)` : ''} ${secs(t00)}`);
process.exit(fail ? 1 : 0);
