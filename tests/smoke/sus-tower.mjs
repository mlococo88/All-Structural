#!/usr/bin/env node
// Suspension Bridge Deflection Theory: tower spring (TWR, 2026-12-19; engineer "add a tower spring").
//   1. A = origin/main vs B = working tree, tower stiffness "none" (default) on the example: model (without the new tower field), load
//      case, envelopes, Cable tension and reactions tables identical (the other sus-* smokes repeat this on old saves).
//   2. B: entered k_T = 1,000 kip/ft through the inputs, lane on the main span only (truck off the bridge): Elevation tab h left / main /
//      right = 1,138 / 1,395 / 1,138 kip and δ₁ = 3.09 in (the independent finite-difference check in the PR body); the cantilever option
//      (3EI/h³ = 928 kip/ft); Cable tab tower-top table (δ, F = k_T δ, base moment) and the ± unbalanced pull in the reactions table;
//      Calculations (tw.k, tw.sys, tw.d1) and Report §7c; no console errors; 390 px.
//   node tests/smoke/sus-tower.mjs [--a origin/main]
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
const ready = p => p.waitForFunction(() => window.__sus && window.__sus.ENV && /^Envelopes up to date/.test(document.getElementById('autoMsg').textContent), null, { timeout: 120000 });
const tab = async (p, t) => { await p.evaluate(t => document.querySelector(`#tabBar [data-ot="${t}"]`).click(), t); await p.waitForTimeout(500); };
const outText = p => p.evaluate(() => document.getElementById('out').innerText);
const open = async (file, model, vw) => { const s = await openPage(file, { vw: vw || 1280, vh: 900, ...(model ? { ls: { [AUTO]: JSON.stringify(model) } } : {}) }); await ready(s.p); await s.p.waitForTimeout(400); return s; };
async function results(p) {
  await ready(p);
  const r = await p.evaluate(() => { const S = window.__sus, seen = new WeakSet(); return JSON.parse(JSON.stringify({ calc: S.calc || '', M: S.M, CASE: S.CASE, ENV: S.ENV }, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v && typeof v === 'object' ? (seen.has(v) ? '[cycle]' : (seen.add(v), v)) : v)); });
  delete r.M.tower; if (r.M.il) delete r.M.il.gov; if (r.M.truss) delete r.M.truss.fb; ['prof', 'grade', 'Lvc'].forEach(k => delete r.M.geom[k]); ['src', 'climate', 'Tset', 'alpha', 'brg'].forEach(k => delete r.M.temp[k]); if (r.ENV.tmp) ['dp', 'dn', 'hsp', 'hsn', 'dlp', 'dln'].forEach(k => delete r.ENV.tmp[k]);
  await tab(p, 'cab'); r.cab = await p.evaluate(() => [...document.querySelectorAll('#out table.tbl')].filter(t => /T dead \(kip\)|Support \(one cable\)/.test(t.innerText)).map(t => t.innerText).join('\n'));
  return r;
}

// 1. none = main
const A = await open(path.join(ADIR, FILE)), B0 = await open(path.join(REPO, FILE));
const ra = await results(A.p), rb = await results(B0.p), d = diff(...TOOLS.sus.norm(ra, rb));
ok(!d.length && ra.cab.length > 200, 'tower stiffness "none" (default): model, case, envelopes, Cable tension and reactions identical to main' + (d.length ? ` (${d.length} differences, first ${JSON.stringify(d[0]).slice(0, 300)})` : ''));
ok(await B0.p.evaluate(() => window.__sus.M.tower.kmode === 'none' && !document.querySelector('[data-twr]')), 'none: no tower-spring output');
const errA = A.errs.slice(); await A.b.close(); await B0.b.close();

// 2. the spring through the inputs
const base = JSON.parse(execFileSync('node', ['-e', `import('${path.join(REPO, 'tests/engine/sus-source.mjs').replace(/\\/g, '/')}').then(m => console.log(JSON.stringify(m.susEngine().susDefaultModel())))`], { encoding: 'utf8' }));
Object.assign(base.view, { X: 3560, laneOn: true, laneMode: 'main' });   // truck off the bridge, lane on the main span
const B = await open(path.join(REPO, FILE), base), p = B.p;
await p.evaluate(() => document.querySelector('#inTabs [data-it=geo]').click());
const set = async (id, v) => { await p.evaluate(([id, v]) => { const i = document.getElementById(id); i.value = String(v); i.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]); await p.waitForTimeout(200); };
ok(await p.evaluate(() => document.querySelector('[data-row="tower.k"]').hidden && document.querySelector('[data-row="tower.I"]').hidden), 'none: k_T, E, I, h hidden');
await set('in_tower_kmode', 'k'); await set('in_tower_k', 1000); await ready(p); await tab(p, 'elev');
const ct = await p.evaluate(() => { const e = document.querySelector('[data-twr=case]'); return e ? e.innerText : ''; });
ok(/1,138 \/ 1,395 \/ 1,138 kip/.test(ct) && /3\.09 \/ -3\.09 in/.test(ct), 'k_T = 1,000 kip/ft, lane on the main span: h 1,138 / 1,395 / 1,138 kip, δ 3.09 / −3.09 in: ' + ct.replace(/\s+/g, ' '));
await tab(p, 'cab');
const tw = await p.evaluate(() => { const t = document.querySelector('#out [data-twr=towers]'); return t ? t.innerText : ''; });
ok(/Left tower top/.test(tw) && /Right tower top/.test(tw), 'Cable tab: tower-top table (δ, F = k_T δ)');
ok(await p.evaluate(() => [...document.querySelectorAll('#out table.tbl')].some(t => /Left tower \(saddle\)[^\n]*±\d/.test(t.innerText))), 'reactions table: the unbalanced pull ± on the towers');
await p.evaluate(() => document.querySelector('#inTabs [data-it=geo]').click());
await set('in_tower_kmode', 'cant'); await set('in_tower_E', 29000); await set('in_tower_I', 2000); await set('in_tower_hb', 300); await ready(p);
ok(await p.evaluate(() => Math.abs(window.__sus.CASE.hs.M - window.__sus.CASE.hs.L) > 1), 'cantilever option: per-segment h');
await tab(p, 'calc');
ok(await p.evaluate(() => ['st-tw.k', 'st-tw.eq', 'st-tw.sys', 'st-tw.d1', 'st-tw.F', 'st-tw.Mb'].every(id => document.getElementById(id)) && /928\.0\s*kip\/ft/.test(document.getElementById('st-tw.k').innerText)), 'Calculations: k_T = 3EI/h³ = 928.0 kip/ft, the segment system, δ, F, base moment');
await tab(p, 'cab'); ok(/Base moment/.test(await p.evaluate(() => document.querySelector('#out [data-twr=towers]').innerText)), 'cantilever: base moment column');
await tab(p, 'rpt'); ok(/§7c Tower spring/.test(await outText(p)), 'Report §7c');
await p.setViewportSize({ width: 390, height: 800 }); await tab(p, 'cab'); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.documentElement.scrollWidth <= 391), '390 px: no sideways page scroll');
const extra = B.errs.filter(e => !errA.includes(e)); ok(!extra.length, 'no console errors' + (extra.length ? ': ' + extra.join(' | ') : ''));
await B.b.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
