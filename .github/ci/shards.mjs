#!/usr/bin/env node
// CI only (GitHub Actions, .github/workflows/tests.yml): splits the engine test files and the browser smokes into shards for the
// job matrices. Not loaded by any tool or test.
//   node .github/ci/shards.mjs engine <n>   -> JSON array of { id, files } (tests/engine/*.test.mjs, tex.test.mjs left out: the
//                                              workflow adds it to every shard, as scratchpad suite.sh does)
//   node .github/ci/shards.mjs smoke <n>    -> JSON array of { id, files } (tests/smoke/*.mjs minus SMOKE_SKIP below)
//   node .github/ci/shards.mjs args <smoke> -> the arguments CI gives that smoke (SMOKE_ARGS below; usually none)
// Balanced by the recorded seconds per file in .github/ci/timings.json (longest first, each file to the shard with the least time
// so far); a file with no recorded time counts as the median of the recorded ones (round-robin when nothing is recorded).
// Refresh timings.json from a run's logs with .github/ci/timings-from-logs.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const [kind, nArg] = process.argv.slice(2);
const n = Math.max(1, parseInt(nArg, 10) || 1);   // (args: nArg is the smoke's file name)

// Smokes that cannot run on their own: they compare two copies of the repository and need the other one given as an argument
// (--a <folder> or two positional roots). They are run by hand for the PR they were written for.
export const SMOKE_SKIP = {
  'abutment-pile-group-parity.mjs': 'two roots required (A = main worktree, B = this tree)',
  'bridge-suite-compare.mjs': '--a <origin/main checkout> required',
  'spread-footing-boussinesq-probe.mjs': '--a <origin/main checkout> required',
  'spread-footing-rebar-ui.mjs': '--a <origin/main checkout> required',
  // helper modules imported by the smokes, not smokes themselves
  'crane-fixtures.mjs': 'helper module (Crane Pick Analyzer smoke fixtures)',
  'sbd-seed.mjs': 'helper module (Steel Bridge localStorage seed)',
};

// Arguments CI gives a smoke (default: none). Each entry says why; remove it when the reason is gone.
export const SMOKE_ARGS = {
  // the sbridge part fails on main too (2026-12-01): its recorded reference commit predates display-text changes of Steel Bridge
  // (Settings window notes, a step's "= no" -> ", no"); re-baselining it is a separate test PR (see the re-baseline note in its header)
  'list-input.mjs': '--part widget,smd,sbeam,bsl,bgeo,gusset,secprop,index,stonearch,bpad,secpropren',
};

let files;
if (kind === 'args') { process.stdout.write(SMOKE_ARGS[nArg] || ''); process.exit(0); }
if (kind === 'engine') files = fs.readdirSync(path.join(ROOT, 'tests', 'engine')).filter(f => f.endsWith('.test.mjs') && f !== 'tex.test.mjs');
else if (kind === 'smoke') files = fs.readdirSync(path.join(ROOT, 'tests', 'smoke')).filter(f => f.endsWith('.mjs') && !SMOKE_SKIP[f]);
else { console.error('usage: shards.mjs engine|smoke <n>'); process.exit(2); }
files.sort();

let rec = {};
try { rec = JSON.parse(fs.readFileSync(path.join(HERE, 'timings.json'), 'utf8'))[kind] || {}; } catch (e) { /* none recorded */ }
const known = Object.values(rec).filter(v => typeof v === 'number').sort((a, b) => a - b);
const dflt = known.length ? known[Math.floor(known.length / 2)] : 1;
const w = f => (typeof rec[f] === 'number' ? rec[f] : dflt);

const shards = Array.from({ length: Math.min(n, files.length) }, (_, i) => ({ id: i + 1, files: [], t: 0 }));
// longest first; ties by name so the split is the same on every run
for (const f of [...files].sort((a, b) => w(b) - w(a) || (a < b ? -1 : 1))) {
  const s = shards.reduce((m, x) => (x.t < m.t ? x : m));
  s.files.push(f); s.t += w(f);
}
for (const s of shards) { s.files.sort(); s.est = Math.round(s.t); delete s.t; s.files = s.files.join(' '); }
process.stdout.write(JSON.stringify(shards));
