#!/usr/bin/env node
// CI only (GitHub Actions, .github/workflows/tests.yml): picks the engine test files and browser smokes to run and splits them into
// shards for the job matrices. Not loaded by any tool or test.
//   node .github/ci/shards.mjs plan full            -> two lines "engine=<json>" and "smoke=<json>" (GITHUB_OUTPUT format): every file
//   node .github/ci/shards.mjs plan <git range>     -> the same for the files a PR's changes touch (range: <base sha>...<head sha>):
//        engine: node tests/engine/affected.mjs <range> (its CLI: test file names, whitespace-separated; nothing when none is affected);
//        smokes: SMOKE SELECTION below. A change to shared/**, tests/lib.mjs, tests/libs/**, tests/engine/harness.mjs | run.mjs |
//        affected.mjs | test-deps.mjs or .github/** runs everything (every engine file and every smoke).
//   node .github/ci/shards.mjs plan <range> --why   -> also lists, on stderr, each changed path and the smokes it selected
//   Each json is an array of { id, files, est } (files: space-separated names); [] = nothing to run (the workflow skips the job).
//   tex.test.mjs (it checks the worked steps the other files of its process record) is added to every engine shard when it is selected.
//   Shards: as few as hold about BUDGET seconds each (at most MAX_ENGINE / MAX_SMOKE), balanced by .github/ci/timings.json (longest
//   first, each file to the shard with the least time so far; a file with no recorded time counts as the median of the recorded ones).
//   Refresh timings.json from a run's logs with .github/ci/timings-from-logs.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const argv = process.argv.slice(2), why = argv.includes('--why');
const [kind, range] = argv.filter(a => a !== '--why');
const BUDGET = 900, MAX_ENGINE = 6, MAX_SMOKE = 13;   // a full run: 6 + 13 shards + plan = 20 jobs, the free plan's limit at once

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

const ENGINE_DIR = path.join(ROOT, 'tests', 'engine'), SMOKE_DIR = path.join(ROOT, 'tests', 'smoke');
const allEngine = fs.readdirSync(ENGINE_DIR).filter(f => f.endsWith('.test.mjs')).sort();
const allSmokeFiles = fs.readdirSync(SMOKE_DIR).filter(f => f.endsWith('.mjs')).sort();
const allSmoke = allSmokeFiles.filter(f => !SMOKE_SKIP[f]);

// ---- SMOKE SELECTION (a PR) ----
// A smoke's text = its own source plus the local modules it imports from tests/smoke (./x.mjs, transitively; ../lib.mjs is not
// included: a change to it runs every smoke). A changed path selects:
//   *.md anywhere (shared/README.md too), fixlog/**, docs/**, tests/engine/**, tests/baselines/**, tests/*.mjs other than lib.mjs
//                    -> no smoke (checked first)
//   shared/**, tests/lib.mjs, tests/libs/**, tests/engine/harness.mjs|run.mjs|affected.mjs|test-deps.mjs, .github/** -> everything
//   apps/<app>/**    -> the smokes naming "apps/<app>", or an app or root page that loads it (one naming "apps/<app>/" or
//                       "../<app>/" in its files; one level further too), i.e. "apps/<other>" or the page's file name
//   tests/smoke/<f>  -> f when it is a smoke; a helper module -> the smokes that import it
//   a root tool page (*.html) or archive/** -> the smokes naming its file name; none -> no smoke (its engine tests still run)
//   anything else (tests/projects/**, data files) -> the smokes naming its file name (tests/projects/<dir>/...: the folder name);
//                       none -> every smoke
const ALL_PATHS = [/^shared\//, /^tests\/lib\.mjs$/, /^tests\/libs\//, /^tests\/engine\/(harness|run|affected|test-deps)\.mjs$/, /^\.github\//];
const NO_SMOKE = [/\.md$/i, /^fixlog\//, /^docs\//, /^tests\/engine\//, /^tests\/baselines\//, p => /^tests\/[^/]+\.mjs$/.test(p) && p !== 'tests/lib.mjs'];
const noSmoke = p => NO_SMOKE.some(r => (typeof r === 'function' ? r(p) : r.test(p)));
function smokeSources() {
  const own = {}, imports = {};
  for (const f of allSmokeFiles) {
    const s = fs.readFileSync(path.join(SMOKE_DIR, f), 'utf8'); own[f] = s;
    imports[f] = [...s.matchAll(/(?:from\s*|import\(\s*)['"]\.\/([^'"]+\.mjs)['"]/g)].map(m => m[1]).filter(x => allSmokeFiles.includes(x));
  }
  const closure = f => { const seen = new Set([f]), todo = [f]; while (todo.length) for (const x of imports[todo.pop()]) if (!seen.has(x)) { seen.add(x); todo.push(x); } return seen; };
  const deps = Object.fromEntries(allSmokeFiles.map(f => [f, closure(f)]));
  const text = Object.fromEntries(allSmokeFiles.map(f => [f, [...deps[f]].map(x => own[x]).join('\n')]));
  return { text, deps };
}
function appLoaders() {   // app -> the names that mean "this opens or loads the app": apps/<app>, another app or a root page loading it
  // Loads only, not mentions (comments name other apps often): an app's file with src / a string path "../<app>/", a root page with
  // src="apps/<app>/" (e.g. Light Pole and Sign Post.html), or a small redirect page (< 8 KB) naming "apps/<app>/" (Steel Bridge Design.html).
  const appsDir = path.join(ROOT, 'apps');
  const apps = fs.existsSync(appsDir) ? fs.readdirSync(appsDir).filter(d => fs.statSync(path.join(appsDir, d)).isDirectory()) : [];
  const files = d => { const out = []; const walk = p => { for (const e of fs.readdirSync(p, { withFileTypes: true })) { const q = path.join(p, e.name);
    if (e.isDirectory()) walk(q); else if (/\.(js|html)$/.test(e.name)) out.push(q); } }; walk(d); return out; };
  const appSrc = Object.fromEntries(apps.map(a => [a, files(path.join(appsDir, a)).map(f => fs.readFileSync(f, 'utf8')).join('\n')]));
  const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));
  const pageSrc = Object.fromEntries(pages.map(p => [p, fs.readFileSync(path.join(ROOT, p), 'utf8')]));
  const names = {};
  for (const a of apps) {
    const esc = a.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
    names[a] = new Set([`apps/${a}`]);
    for (const b of apps) if (b !== a && new RegExp(`(src\\s*=\\s*|['"\`])\\.\\./${esc}/`).test(appSrc[b])) names[a].add(`apps/${b}`);
    for (const p of pages) if (new RegExp(`src\\s*=\\s*["']apps/${esc}/`).test(pageSrc[p]) || (pageSrc[p].length < 8192 && pageSrc[p].includes(`apps/${a}/`))) names[a].add(p);
  }
  for (const a of apps) for (const n of [...names[a]]) { const m = n.match(/^apps\/(.+)$/); if (m && names[m[1]]) for (const x of names[m[1]]) names[a].add(x); }
  return names;
}
function selectSmokes(changed) {
  const { text, deps } = smokeSources(), loaders = appLoaders(), sel = new Set();
  // a name in a smoke's text: "apps/<app>" anywhere; a file name only whole (not "apps/x/index.html" for a root "index.html")
  const naming = s => { const re = new RegExp(`(^|[^\\w/.-])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
    return allSmoke.filter(f => (s.startsWith('apps/') ? text[f].includes(s) : re.test(text[f]))); };
  let all = false;
  for (const p of changed) {
    let got;
    if (noSmoke(p)) got = [];
    else if (ALL_PATHS.some(r => r.test(p))) got = 'ALL';
    else if (/^apps\/[^/]+\//.test(p)) { const a = p.split('/')[1]; got = [...new Set([...(loaders[a] || [`apps/${a}`])].flatMap(naming))]; }
    else if (/^tests\/smoke\//.test(p)) { const f = p.slice('tests/smoke/'.length); got = allSmoke.includes(f) ? [f] : allSmoke.filter(s => deps[s].has(f)); }
    else if ((!p.includes('/') && /\.html$/i.test(p)) || /^archive\//.test(p)) got = naming(path.basename(p));
    else { const m = p.match(/^tests\/projects\/([^/]+)\//); got = naming(m ? m[1] : path.basename(p)); if (!got.length) got = 'ALL'; }
    if (why) console.error(`  ${p} -> smokes: ${got === 'ALL' ? 'ALL (and every engine file)' : got.join(' ') || '(none)'}`);
    if (got === 'ALL') all = true; else got.forEach(f => sel.add(f));
  }
  return { files: all ? allSmoke : [...sel].sort(), all };
}

// ---- engine files (a PR): tests/engine/affected.mjs <range>, through its CLI ----
// affected.mjs maps every shared/** path to ALL, documentation (shared/README.md) included. When the only paths it maps to ALL are
// shared/**/*.md, the plan takes the union of what it maps the other paths to (its --why lines "  <path>  ->  <how>: <files>"), plus
// tex.test.mjs (its one "no steps recorded" failure is tolerated). If those lines cannot be read, its own answer (ALL) stands.
function affectedEngine(range, changed) {
  const r = spawnSync('node', [path.join(ENGINE_DIR, 'affected.mjs'), '--why', range], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error('affected.mjs failed: ' + r.stderr);
  const own = r.stdout.split(/\s+/).filter(f => allEngine.includes(f));
  const mdShared = changed.filter(p => /^shared\/.*\.md$/i.test(p));
  if (!mdShared.length || own.length < allEngine.length) return own;
  const lines = r.stderr.split('\n'), sel = new Set();
  for (const p of changed) {
    if (mdShared.includes(p)) continue;
    const l = lines.find(x => x.startsWith(`  ${p}  ->  `));
    if (!l || /->\s+ALL\b/.test(l)) return own;   // not readable, or another path maps to ALL: affected.mjs's answer
    const m = l.match(/:\s+(\S+\.test\.mjs(?:\s+\S+\.test\.mjs)*)\s*$/);
    if (m) m[1].split(/\s+/).forEach(f => sel.add(f));
  }
  if (why) console.error(`  (${mdShared.join(' ')}: documentation, not counted as a shared-code change)`);
  if (sel.size) sel.add('tex.test.mjs');
  return allEngine.filter(f => sel.has(f));
}

// ---- packing ----
let rec = {};
try { rec = JSON.parse(fs.readFileSync(path.join(HERE, 'timings.json'), 'utf8')); } catch (e) { /* none recorded */ }
function pack(files, k, max, extra) {
  if (!files.length) return [];
  const t = rec[k] || {}, known = Object.values(t).filter(v => typeof v === 'number').sort((a, b) => a - b);
  const dflt = known.length ? known[Math.floor(known.length / 2)] : 60, w = f => (typeof t[f] === 'number' ? t[f] : dflt);
  const total = files.reduce((s, f) => s + w(f), 0);
  const n = Math.max(1, Math.min(max, files.length, Math.ceil(total / BUDGET)));
  const shards = Array.from({ length: n }, (_, i) => ({ id: i + 1, files: [], t: 0 }));
  for (const f of [...files].sort((a, b) => w(b) - w(a) || (a < b ? -1 : 1))) { const s = shards.reduce((m, x) => (x.t < m.t ? x : m)); s.files.push(f); s.t += w(f); }
  return shards.map(s => ({ id: s.id, files: [...s.files.sort(), ...extra].join(' '), est: Math.round(s.t) }));
}

if (kind !== 'plan' || !range) { console.error('usage: shards.mjs plan full|<git range> [--why]'); process.exit(2); }
let engine, smoke;
if (range === 'full') { engine = allEngine; smoke = allSmoke; }
else {
  const changed = execFileSync('git', ['-C', ROOT, 'diff', '--name-only', '--no-renames', range], { encoding: 'utf8' }).split('\n').filter(Boolean);
  if (why) console.error(`changed paths: ${changed.length}`);
  const s = selectSmokes(changed);
  if (s.all) { engine = allEngine; smoke = allSmoke; }
  else {
    engine = affectedEngine(range, changed);
    smoke = s.files;
  }
}
if (why) console.error(`engine files: ${engine.length} of ${allEngine.length}; smokes: ${smoke.length} of ${allSmoke.length}`);
const tex = engine.includes('tex.test.mjs'), rest = engine.filter(f => f !== 'tex.test.mjs');
let e = pack(rest, 'engine', MAX_ENGINE, tex ? ['tex.test.mjs'] : []);
if (!e.length && tex) e = [{ id: 1, files: 'tex.test.mjs', est: 0 }];
process.stdout.write(`engine=${JSON.stringify(e)}\nsmoke=${JSON.stringify(pack(smoke, 'smoke', MAX_SMOKE, []))}\n`);
