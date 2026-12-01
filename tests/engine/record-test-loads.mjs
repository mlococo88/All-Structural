#!/usr/bin/env node
// record-test-loads.mjs: writes tests/engine/loads-map.json, the map affected.mjs reads to select only the test files that load a changed file
// (affected-narrow, 2026-12-01). Each tests/engine/*.test.mjs runs in its own node process (full mode, no QUICK) with loads-hook.mjs
// preloaded, which records every repository file and folder the process reads through node:fs; local helper modules a test imports
// are added from its source (affected.mjs reads them the same way). Each entry carries a hash of the test file and its helper modules:
// when either changes, affected.mjs no longer trusts the entry and maps that test by the older, wider rule until this is run again.
//   node tests/engine/record-test-loads.mjs [name fragments ...]     JOBS=3 for 3 processes at once (default 2)
// With name fragments only those entries are re-recorded; the others are kept. A test that fails is still recorded (what it read).
// RESUME=1 skips the files whose entry is already current (its hash matches): to continue a recording that was stopped. The map is
// written after every file.
// Takes as long as a full run (each file once); run it after adding or changing test files, then commit loads-map.json.
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { DIR, ROOT, TESTS, testDeps, depsHash, readMap } from './test-deps.mjs';

const MAP = path.join(DIR, 'loads-map.json'), JOBS = Math.max(1, +process.env.JOBS || 2), filt = process.argv.slice(2);
const old = readMap() || { tests: {} };
const deps = testDeps(), out = { ...old.tests };
const todo = TESTS.filter(f => !filt.length || filt.some(x => x.endsWith('.test.mjs') ? f === x : f.includes(x)))
  .filter(f => !process.env.RESUME || !(out[f] && out[f].hash === depsHash(deps[f])));
const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'loads-'));
let i = 0, done = 0;
const one = f => new Promise(res => {
  const o = path.join(tmp, f + '.json'), t0 = Date.now(), env = { ...process.env, LOADS_OUT: o }; delete env.QUICK;
  const p = spawn(process.execPath, ['--import', pathURL(path.join(DIR, 'loads-hook.mjs')), path.join(DIR, 'run.mjs'), f], { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let last = ''; p.stdout.on('data', d => { last = (last + d).slice(-400); }); p.stderr.on('data', () => {});
  p.on('close', code => {
    const r = fs.existsSync(o) ? JSON.parse(fs.readFileSync(o, 'utf8')) : { files: [], dirs: [] }, mods = [...deps[f].mods];
    out[f] = { hash: depsHash(deps[f]), spawn: deps[f].spawn, files: [...new Set([...r.files, ...mods])].sort(), dirs: r.dirs };
    write();
    console.log(`${++done}/${todo.length} ${f} exit ${code} ${((Date.now() - t0) / 1000).toFixed(0)} s, ${out[f].files.length} files, ${r.dirs.length} folders${code ? '  (' + last.trim().split('\n').pop() + ')' : ''}`);
    res();
  });
});
function pathURL(p) { return new URL('file://' + p).href; }
const known = execFileSync('git', ['-C', ROOT, 'ls-files'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter(p => p && !p.startsWith('tests/engine/'));
const head = (() => { try { return execFileSync('git', ['-C', ROOT, 'rev-parse', '--short=8', 'HEAD'], { encoding: 'utf8' }).trim(); } catch (e) { return ''; } })();
function write() {
  for (const k of Object.keys(out)) if (!TESTS.includes(k)) delete out[k];   // a test file deleted since
  // compact: every path once (paths), each entry's files and folders as indexes into it; one line per test file
  const paths = [...new Set([...known, ...Object.values(out).flatMap(e => [...e.files, ...e.dirs])])].sort(), ix = new Map(paths.map((p, k) => [p, k]));
  const tests = Object.keys(out).sort().map(k => `${JSON.stringify(k)}: ${JSON.stringify({ hash: out[k].hash, spawn: out[k].spawn, files: out[k].files.map(p => ix.get(p)), dirs: out[k].dirs.map(p => ix.get(p)) })}`);
  fs.writeFileSync(MAP + '.tmp', `{"note": "Written by tests/engine/record-test-loads.mjs; read by affected.mjs and test-deps.mjs readMap. Do not edit by hand.",\n"recordedAt": ${JSON.stringify(new Date().toISOString().slice(0, 10))}, "head": ${JSON.stringify(head)},\n`
    + `"known": ${JSON.stringify(known.map(p => ix.get(p)))},\n"paths": ${JSON.stringify(paths)},\n"tests": {\n${tests.join(',\n')}\n}}\n`);
  fs.renameSync(MAP + '.tmp', MAP);
  return tests.length;
}
await Promise.all(Array.from({ length: JOBS }, async () => { while (i < todo.length) await one(todo[i++]); }));
const n = write();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`wrote ${path.relative(ROOT, MAP)}: ${n} test files, ${known.length} known repository files`);
