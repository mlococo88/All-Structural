#!/usr/bin/env node
// Suspension Bridge Deflection Theory: roadway profile by grades and a vertical curve, and the "cable below the roadway" warning
// (VPRF, 2026-12-19; engineer: "Add both").
//   1. A = origin/main vs B = working tree, on the example and on three saved models of the old format (no profile fields: they open as
//      the parabola): model inputs, load case, envelopes and the Hangers tab table identical.
//   2. B: h_T 250, f 220, e 50 -> the warning in the warnings area and on the Summary (main span, X = 1,750 ft, 20.00 ft below);
//      h_T 282.1, f 219.5, e 58 -> no warning.
//   3. B: Profile "Grades and vertical curve" (symmetric) through the inputs (g = 4 %, L_vc 1,500 ft, L 2,150 ft): rows shown / hidden, the
//      Hangers tab check line (towers 30.00 ft, midspan 58.00 ft) and the worked steps; no warning; no console errors beyond main's.
//   node tests/smoke/sus-profile.mjs [--a origin/main]
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { openPage, REPO, diff } from '../lib.mjs';
import { TOOLS } from './project-library.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const REF = arg('a', 'origin/main'), FILE = 'Suspension Bridge Deflection Theory.html', AUTO = 'susbridge.v1.model';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; return c; };
const sha = execFileSync('git', ['-C', REPO, 'rev-parse', '--short', REF], { encoding: 'utf8' }).trim();
const ADIR = path.join(os.tmpdir(), 'allstruct-tests', 'tree-' + sha);
if (!fs.existsSync(path.join(ADIR, '.done'))) { fs.mkdirSync(ADIR, { recursive: true }); execFileSync('sh', ['-c', `git -C "${REPO}" archive ${sha} | tar -x -C "${ADIR}"`]); fs.writeFileSync(path.join(ADIR, '.done'), sha); }
const FA = path.join(ADIR, FILE), FB = path.join(REPO, FILE);
const NEW = ['prof', 'grade', 'Lvc'];   // the new profile fields (left out of the A / B comparison of the model)
const ready = p => p.waitForFunction(() => window.__sus && window.__sus.ENV && /^Envelopes up to date/.test(document.getElementById('autoMsg').textContent), null, { timeout: 60000 });
const tab = async (p, t) => { await p.evaluate(t => document.querySelector(`#tabBar [data-ot="${t}"]`).click(), t); await p.waitForTimeout(400); };
async function results(p) {
  await ready(p);
  const r = await p.evaluate(() => { const S = window.__sus, seen = new WeakSet(); return JSON.parse(JSON.stringify({ calc: S.calc || '', M: S.M, CASE: S.CASE, ENV: S.ENV }, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v && typeof v === 'object' ? (seen.has(v) ? '[cycle]' : (seen.add(v), v)) : v)); });
  NEW.forEach(k => delete r.M.geom[k]); ['src', 'climate', 'Tset', 'alpha', 'brg'].forEach(k => delete r.M.temp[k]); delete r.M.tower; if (r.M.il) delete r.M.il.gov; if (r.M.truss) delete r.M.truss.fb;   // THM / TWR fields
  await tab(p, 'hng'); r.hangers = await p.evaluate(() => { const t = document.querySelector('#out .tscroll table'); return t ? t.innerText : ''; });
  return r;
}
const open = async (file, model) => { const s = await openPage(file, { vw: 1280, vh: 900, ...(model ? { ls: { [AUTO]: JSON.stringify(model) } } : {}) }); await ready(s.p); await s.p.waitForTimeout(400); return s; };

// 1. A vs B
const base = JSON.parse(execFileSync('node', ['-e', `import('${path.join(REPO, 'tests/engine/sus-source.mjs').replace(/\\/g, '/')}').then(m => console.log(JSON.stringify(m.susEngine().susDefaultModel())))`], { encoding: 'utf8' }));
NEW.forEach(k => delete base.geom[k]); ['src', 'climate', 'Tset', 'alpha', 'brg'].forEach(k => delete base.temp[k]); delete base.tower;   // an old-format model (saved before VPRF / THM)
const variant = o => { const m = JSON.parse(JSON.stringify(base)); Object.assign(m.geom, o); return m; };
const cases = [['the example (no autosave)', null], ['old save, crest e = 6 ft', variant({ vc: 6, L: 2150 })], ['old save, sag e = -3 ft, side spans not suspended', variant({ vc: -3, sideSusp: false })], ['old save, e = 58, h_T 282.1, f 219.5', variant({ vc: 58, hT: 282.1, f: 219.5 })]];
let errA = [];
for (const [name, model] of cases) {
  const A = await open(FA, model), B = await open(FB, model);
  const ra = await results(A.p), rb = await results(B.p), d = diff(...TOOLS.sus.norm(ra, rb));
  ok(!d.length && ra.hangers.length > 100, `${name}: results and hanger table identical to main` + (d.length ? ` (${d.length} differences, first ${JSON.stringify(d[0]).slice(0, 300)})` : ''));
  if (model) ok(await B.p.evaluate(() => window.__sus.M.geom.prof === 'para'), `${name}: opens as the parabola`);
  errA.push(...A.errs); await A.b.close();
  const extra = B.errs.filter(e => !errA.includes(e)); ok(!extra.length, `${name}: no console errors beyond main's` + (extra.length ? ': ' + extra.join(' | ') : '')); await B.b.close();
}

// 2. the warning
{ const B = await open(FB, variant({ hT: 250, f: 220, vc: 50 })), p = B.p;
  const w = await p.evaluate(() => { const e = document.querySelector('#errBox [data-warn=cable-below]'); return e ? e.innerText : ''; });
  ok(/Main span at X = 1,750\.0 ft, 20\.00 ft below/.test(w) && /at the side-span ends/.test(w), 'h_T 250, f 220, e 50: warning in the warnings area (main span, X = 1,750 ft, 20.00 ft below, the datum hint): ' + w.replace(/\s+/g, ' ').slice(0, 160));
  await tab(p, 'sum'); const ws = await p.evaluate(() => { const e = document.querySelector('#out [data-warn=cable-below]'); return e ? e.innerText : ''; });
  ok(/Main span: at X = 1,750\.0 ft/.test(ws) && /20\.00 ft below the roadway/.test(ws) && /at the side-span ends/.test(ws), 'and on the Summary, in full (span, station, depth, the datum hint)');
  await B.b.close(); }
{ const B = await open(FB, variant({ hT: 282.1, f: 219.5, vc: 58 })), p = B.p;
  await tab(p, 'sum'); ok(await p.evaluate(() => !document.querySelector('[data-warn=cable-below]')), 'h_T 282.1, f 219.5, e 58: no warning'); await B.b.close(); }

// 3. grades and vertical curve through the inputs
{ const B = await open(FB, variant({ L: 2150, hT: 282.1, f: 219.5 })), p = B.p;
  await p.evaluate(() => document.querySelector('#inTabs [data-it=geo]').click());
  const set = async (id, v) => { await p.evaluate(([id, v]) => { const i = document.getElementById(id); i.value = String(v); i.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]); await p.waitForTimeout(150); };
  ok(await p.evaluate(() => document.querySelector('[data-row="geom.grade"]').hidden && !document.querySelector('[data-row="geom.vc"]').hidden), 'parabola: e shown, grade hidden');
  await set('in_geom_prof', 'gvc'); await set('in_geom_grade', 4); await set('in_geom_Lvc', 1500);
  ok(await p.evaluate(() => !document.querySelector('[data-row="geom.grade"]').hidden && !document.querySelector('[data-row="geom.Lvc"]').hidden && document.querySelector('[data-row="geom.vc"]').hidden && !document.querySelector('[data-row="geom.g2"], [data-row="geom.xPVI"], [data-row="geom.pviAt"]')), 'grades and vertical curve (symmetric): g and L_vc shown, e hidden; no g₂ / PVI-station inputs');
  await ready(p); await tab(p, 'hng');
  const t = await p.evaluate(() => document.getElementById('out').innerText);
  ok(/at the towers 30\.00 ft and 30\.00 ft, at midspan 58\.00 ft/.test(t), 'Hangers tab check line: towers 30.00 ft, midspan 58.00 ft');
  ok(/assumed symmetric/.test(t) && /h_A1 and h_A2 are from this same level/.test(t), 'the symmetry assumption and the common datum stated in the worked profile');
  ok(['PVI station', 'PVI elevation', 'Begin of vertical curve', 'End of vertical curve', 'Roadway at the left tower', 'Roadway at the main-span center', 'Roadway at the right tower'].every(l => t.includes(l)), 'the profile worked (X_PVI, z_PVI, BVC, EVC, towers, midspan)');
  ok(await p.evaluate(() => !document.querySelector('[data-warn=cable-below]')), 'no warning (cable 4.6 ft above the roadway at midspan)');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('susbridge.v1.model')).geom.prof === 'gvc'), 'autosave holds the profile');
  ok(!B.errs.length, 'no console errors' + (B.errs.length ? ': ' + B.errs.join(' | ') : ''));
  await B.b.close(); }
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
