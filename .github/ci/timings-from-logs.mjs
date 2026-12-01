#!/usr/bin/env node
// CI only: rebuilds .github/ci/timings.json (seconds per test file, used by shards.mjs to balance the shards) from the job logs of
// one completed run of .github/workflows/tests.yml.
//   node .github/ci/timings-from-logs.mjs <run id>        (needs the gh CLI, REST only; writes .github/ci/timings.json)
// Engine: a file's time is from the end of the file before it in the shard (or the start of the step) to its last result line,
// read from the log's own timestamps. Smokes: the "OK|BAD <file> exit <e> <n>s" summary lines.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const run = process.argv[2];
if (!run) { console.error('usage: timings-from-logs.mjs <run id>'); process.exit(2); }
const REPO = process.env.GITHUB_REPOSITORY || 'mlococo88/All-Structural';
const gh = (...a) => execFileSync('gh', ['api', ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
const jobs = JSON.parse(gh(`repos/${REPO}/actions/runs/${run}/jobs?per_page=100`)).jobs;
const out = { engine: {}, smoke: {} };
for (const j of jobs) {
  if (!/^(engine|smokes) \d+$/.test(j.name)) continue;
  const log = gh(`repos/${REPO}/actions/jobs/${j.id}/logs`).split('\n');
  const ts = l => Date.parse(l.slice(0, 28));
  if (j.name.startsWith('smokes')) {
    for (const l of log) { const m = l.match(/ (OK|BAD) (\S+\.mjs) exit \d+ (\d+)s$/); if (m) out.smoke[m[2]] = +m[3]; }
    continue;
  }
  let t0 = null, cur = null, last = null;
  for (const l of log) {
    if (l.includes('##[group]Run ')) { t0 = ts(l); continue; }
    const m = l.match(/^\S+\s+(?:ok|FAIL)\s+(\S+\.test\.mjs) :: /);
    if (!m) continue;
    const t = ts(l);
    if (m[1] !== cur) { if (cur) { out.engine[cur] = Math.round((last - t0) / 100) / 10; t0 = last; } cur = m[1]; }
    last = t;
  }
  if (cur) out.engine[cur] = Math.round((last - t0) / 100) / 10;
}
delete out.engine['tex.test.mjs'];
const sortObj = o => Object.fromEntries(Object.entries(o).sort());
const res = { note: `seconds per file, from run ${run} (ubuntu-latest); refresh with .github/ci/timings-from-logs.mjs <run id>`, engine: sortObj(out.engine), smoke: sortObj(out.smoke) };
fs.writeFileSync(path.join(HERE, 'timings.json'), JSON.stringify(res, null, 1) + '\n');
console.log(`engine files ${Object.keys(res.engine).length}, total ${Object.values(res.engine).reduce((a, b) => a + b, 0).toFixed(0)} s; smokes ${Object.keys(res.smoke).length}, total ${Object.values(res.smoke).reduce((a, b) => a + b, 0)} s`);
