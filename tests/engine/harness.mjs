// Helpers for the engine tests (tests/engine/*.test.mjs). Node only, no npm.
//
// loadShared('moving-load.js', ...) evaluates classic scripts from shared/ in
// one fresh vm context, the way a page loads them with <script src>, and
// returns that context (its `window` is the context itself).
// Objects made inside the context have that context's prototypes, so compare
// them with plain()/JSON, not assert.deepStrictEqual against Node objects.
// test(name, fn) registers a test; run.mjs runs them all.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const SHARED = path.join(ROOT, 'shared');
// The old single-file Steel Bridge Design (GirderDetail + Preliminary sizing pl-src + ST-Girder st-src), archived 2026-11-19 (SBDA): the
// parity tests read GirderDetail's, PlateLine's and ST-Girder's own code from this copy. The root "Steel Bridge Design.html" is now a redirect.
export const SBD_ARCHIVE_FILE = 'archive/Steel Bridge Design (archived 2026-11-19).html';
export const SBD_ARCHIVE = path.join(ROOT, SBD_ARCHIVE_FILE);

export function loadShared(...files) {
  const ctx = { console };
  ctx.window = ctx; ctx.self = ctx;
  vm.createContext(ctx);
  for (const f of files) {
    const p = path.isAbsolute(f) ? f : path.join(SHARED, f);
    // PCINE-SH (2026-12-10): apps/ps-bridge/engine/sections.js and pcine.js read window.SharedPcine at load; the page loads
    // shared/pcine-deckbeams.js before them (apps/ps-bridge/index.html), so the harness does the same here.
    if (!ctx.SharedPcine && /apps[\\/]ps-bridge[\\/]engine[\\/](sections|pcine)\.js$/.test(p)) { const q = path.join(SHARED, 'pcine-deckbeams.js'); vm.runInContext(fs.readFileSync(q, 'utf8'), ctx, { filename: q }); }
    // SHLL-D (2026-12-21): (SHLL-E: also lldf-pier.js and apps/steel-bridge/engine/analysis.js) apps/ps-bridge/engine/lldf-fg.js and lldf-next.js call window.SharedLLDF; the page loads shared/lldf.js before them
    if (!ctx.SharedLLDF && /apps[\\/](ps-bridge[\\/]engine[\\/]lldf-(fg|next|pier)|steel-bridge[\\/]engine[\\/]analysis)\.js$/.test(p)) { const q = path.join(SHARED, 'lldf.js'); vm.runInContext(fs.readFileSync(q, 'utf8'), ctx, { filename: q }); }
    // FENCE-PS (2026-12-22): apps/steel-bridge/engine/drawings.js and apps/ps-bridge/ui/xsfig.js draw a fence with window.SharedBarrier; both pages load shared/barrier.js before them
    if (!ctx.SharedBarrier && /apps[\\/](steel-bridge[\\/]engine[\\/]drawings|ps-bridge[\\/]ui[\\/]xsfig)\.js$/.test(p)) { const q = path.join(SHARED, 'barrier.js'); vm.runInContext(fs.readFileSync(q, 'utf8'), ctx, { filename: q }); }
    vm.runInContext(fs.readFileSync(p, 'utf8'), ctx, { filename: p });
    if (path.basename(p) === 'steps.js') recordSteps(ctx.SharedSteps);
  }
  return ctx;
}

// Every worked step any test makes (SharedSteps.step, work().add) is recorded here, so that tex.test.mjs (run last) can
// parse each step's TeX (sym, eq, sub, unit) with KaTeX. Recording only: the step objects and values are unchanged.
// Digits are folded to '0' (a number parses the same whatever its digits), which keeps the set small.
export const stepTex = new Map();   // folded TeX -> { tex, id, field }
function recordSteps(S) {
  if (!S || S.__recorded) return;
  const keep = s => { if (!s) return; for (const k of ['sym', 'eq', 'sub', 'unit']) { const t = s[k]; if (typeof t !== 'string' || !t) continue;
    const f = t.replace(/\d+/g, '0'); if (!stepTex.has(f)) stepTex.set(f, { tex: t, id: s.id, field: k }); } };
  const step0 = S.step, work0 = S.work;
  S.step = o => { const s = step0(o); keep(s); return s; };
  S.work = prefix => { const w = work0(prefix), add0 = w.add; w.add = o => { const v = add0(o); keep(w.steps[w.steps.length - 1]); return v; }; return w; };
  Object.defineProperty(S, '__recorded', { value: true });
}

// Deep copy into this realm; keeps -0, NaN and ±Infinity distinguishable.
export function plain(v) {
  if (typeof v === 'number') {
    if (Number.isNaN(v)) return 'NaN';
    if (!Number.isFinite(v)) return v > 0 ? 'Inf' : '-Inf';
    return Object.is(v, -0) ? '-0' : v;
  }
  if (Array.isArray(v)) return v.map(plain);
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) o[k] = plain(v[k]); return o; }
  return v;
}

export const tests = [];
// test(name, fn[, { quick }]): `quick` says what quick mode (QUICK=1, see run.mjs) does with a heavy test. Full mode (the default)
// always runs fn, every assertion.
//   quick: 'skip'       quick mode skips the test; run.mjs prints "skip ... :: <name>  skipped (quick)"
//   quick: <function>   quick mode runs this smaller version instead of fn (its assertions are a subset of fn's, on fewer cases)
// A test file can also read QUICK itself, to build a smaller case list at load time (say so in the test's name).
export const QUICK = process.env.QUICK === '1';
export function test(name, fn, opts) { tests.push({ name, fn, quick: opts && opts.quick }); }
