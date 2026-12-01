// test-deps.mjs: what each tests/engine/*.test.mjs is made of, for affected.mjs and record-test-loads.mjs (affected-narrow, 2026-12-01).
// testDeps(): test file -> { text: its source plus the local modules it imports (transitively; harness.mjs excluded: every file imports it,
// and a change to it runs all), mods: Set of those modules' repo-relative paths, spawn: true when it starts other processes (child_process
// or worker_threads: what they read is not recorded) }. depsHash(d): a hash of that text, stored in loads-map.json with each entry.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const DIR = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(DIR, '..', '..');
export const TESTS = fs.readdirSync(DIR).filter(f => f.endsWith('.test.mjs')).sort();
export const rel = p => path.relative(ROOT, p).split(path.sep).join('/');

export function testDeps() {
  const SBD_ARCHIVE_FILE = (/SBD_ARCHIVE_FILE\s*=\s*'([^']+)'/.exec(fs.readFileSync(path.join(DIR, 'harness.mjs'), 'utf8')) || [])[1] || 'archive/';
  const deps = {};
  for (const t of TESTS) {
    const mods = new Set(), parts = [], todo = [path.join(DIR, t)];
    while (todo.length) {
      const p = todo.pop(); if (mods.has(rel(p)) || !fs.existsSync(p)) continue;
      mods.add(rel(p)); const src = fs.readFileSync(p, 'utf8'); parts.push(src);
      for (const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)) {
        const q = path.resolve(path.dirname(p), m[1]); if (path.basename(q) !== 'harness.mjs') todo.push(q);
      }
    }
    const own = parts.join('\n');
    let text = own;
    if (/\bSBD_ARCHIVE(_FILE)?\b/.test(text)) text += '\n' + SBD_ARCHIVE_FILE;   // the archived Steel Bridge Design, through harness.mjs
    deps[t] = { text, own, mods, spawn: /\bnode:child_process\b|['"]child_process['"]|\bworker_threads\b/.test(own) };
  }
  return deps;
}
export const depsHash = d => crypto.createHash('sha256').update(d.own).digest('hex').slice(0, 16);

/* readMap(): loads-map.json with its indexes resolved ({ recordedAt, head, known: [path], tests: { file: { hash, spawn, files, dirs } } }),
   null when there is none or it cannot be read. The old, uncompacted form (paths written out) is read too. */
export function readMap() {
  let m; try { m = JSON.parse(fs.readFileSync(path.join(DIR, 'loads-map.json'), 'utf8')); } catch (e) { return null; }
  const P = Array.isArray(m.paths) ? m.paths : null, at = v => P && typeof v === 'number' ? P[v] : v;
  const tests = {}; for (const [k, e] of Object.entries(m.tests || {})) tests[k] = { ...e, files: (e.files || []).map(at), dirs: (e.dirs || []).map(at) };
  return { ...m, known: (m.known || []).map(at), tests };
}
