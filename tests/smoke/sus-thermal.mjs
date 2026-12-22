#!/usr/bin/env node
// Suspension Bridge Deflection Theory: temperature (THM, 2026-12-19; engineer "Add all three"): the temperature case on its own
// (Temperature tab), +Δt / −Δt from AASHTO LRFD 10th Ed. 3.12.2.1 Procedure A, and truss end movements.
//   1. A = origin/main vs B = working tree on an old save with an entered Δt = 30 °F (no new fields) and on the example: model, load case,
//      envelopes (with the temperature cases), the Cable tension table, the Truss envelope tab and the Truss members table identical.
//   2. B: AASHTO Procedure A through the inputs (L = 2,150 ft, moderate, T_set = 68 °F): rows shown / hidden; Temperature tab: +52 / −68 °F,
//      h −360 / +483 kip, midspan −29.76 / +38.78 in (+ up), main-span end movement 8.72 / 11.40 / 20.12 in, the deflection and moment
//      diagrams, the worked steps; Cable stages "DL ± temp" rows; Calculations 7 and Report §7b; no console errors; 390 px.
//   node tests/smoke/sus-thermal.mjs [--a origin/main]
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
const GNEW = ['prof', 'grade', 'Lvc'], TNEW = ['src', 'climate', 'Tset', 'alpha', 'brg'];
const ready = p => p.waitForFunction(() => window.__sus && window.__sus.ENV && /^Envelopes up to date/.test(document.getElementById('autoMsg').textContent), null, { timeout: 90000 });
const tab = async (p, t) => { await p.evaluate(t => document.querySelector(`#tabBar [data-ot="${t}"]`).click(), t); await p.waitForTimeout(500); };
const outText = p => p.evaluate(() => document.getElementById('out').innerText);
async function results(p) {
  await ready(p);
  const r = await p.evaluate(() => { const S = window.__sus, seen = new WeakSet(); return JSON.parse(JSON.stringify({ calc: S.calc || '', M: S.M, CASE: S.CASE, ENV: S.ENV }, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v && typeof v === 'object' ? (seen.has(v) ? '[cycle]' : (seen.add(v), v)) : v)); });
  GNEW.forEach(k => delete r.M.geom[k]); TNEW.forEach(k => delete r.M.temp[k]); delete r.M.tower; if (r.M.il) delete r.M.il.gov; if (r.M.truss) delete r.M.truss.fb; if (r.ENV.tmp) { delete r.ENV.tmp.dp; delete r.ENV.tmp.dn; }
  await tab(p, 'cab'); r.tension = await p.evaluate(() => { const t = [...document.querySelectorAll('#out table.tbl')].find(x => /T dead \(kip\)/.test(x.innerText)); return t ? t.innerText : ''; });
  await tab(p, 'env'); r.env = await outText(p);
  await tab(p, 'mem'); await p.waitForFunction(() => /Truss member forces up to date/.test(document.getElementById('autoMsg').textContent) && !document.querySelector('#out .spin'), null, { timeout: 120000 }); await p.waitForTimeout(300);
  r.mem = await p.evaluate(() => { const t = document.querySelector('#out table.tbl'); return t ? t.innerText : ''; });
  return r;
}
const open = async (file, model, vw) => { const s = await openPage(file, { vw: vw || 1280, vh: 900, ...(model ? { ls: { [AUTO]: JSON.stringify(model) } } : {}) }); await ready(s.p); await s.p.waitForTimeout(400); return s; };
const base = JSON.parse(execFileSync('node', ['-e', `import('${path.join(REPO, 'tests/engine/sus-source.mjs').replace(/\\/g, '/')}').then(m => console.log(JSON.stringify(m.susEngine().susDefaultModel())))`], { encoding: 'utf8' }));
GNEW.forEach(k => delete base.geom[k]); TNEW.forEach(k => delete base.temp[k]); delete base.tower;   // the old format

// 1. A vs B
let errA = [];
for (const [name, model] of [['old save, entered Δt = 30 °F', Object.assign(JSON.parse(JSON.stringify(base)), { temp: { dt: 30 } })], ['the example (no autosave)', null]]) {
  const A = await open(path.join(ADIR, FILE), model), B = await open(path.join(REPO, FILE), model);
  const ra = await results(A.p), rb = await results(B.p), d = diff(...TOOLS.sus.norm(ra, rb));
  ok(!d.length && ra.tension.length > 100 && ra.mem.length > 100, `${name}: model, case, envelopes, Cable tension, Truss envelope and Truss members identical to main` + (d.length ? ` (${d.length} differences, first ${JSON.stringify(d[0]).slice(0, 300)})` : ''));
  if (model) ok(await B.p.evaluate(() => window.__sus.M.temp.src === 'entered'), `${name}: opens as "entered"`);
  errA.push(...A.errs); await A.b.close();
  const extra = B.errs.filter(e => !errA.includes(e)); ok(!extra.length, `${name}: no console errors beyond main's` + (extra.length ? ': ' + extra.join(' | ') : '')); await B.b.close();
}

// 2. AASHTO Procedure A through the inputs
const B = await open(path.join(REPO, FILE), Object.assign(JSON.parse(JSON.stringify(base)), { geom: Object.assign({}, base.geom, { L: 2150 }) })), p = B.p;
await p.evaluate(() => document.querySelector('#inTabs [data-it=cab]').click());
const set = async (id, v) => { await p.evaluate(([id, v]) => { const i = document.getElementById(id); i.value = String(v); i.dispatchEvent(new Event('change', { bubbles: true })); }, [id, v]); await p.waitForTimeout(200); };
ok(await p.evaluate(() => !document.querySelector('[data-row="temp.dt"]').hidden && document.querySelector('[data-row="temp.climate"]').hidden && document.querySelector('[data-row="temp.Tset"]').hidden), 'entered: ±Δt shown, climate / T_set hidden');
await set('in_temp_src', 'aashto'); await set('in_temp_climate', 'moderate'); await set('in_temp_Tset', 68);
ok(await p.evaluate(() => document.querySelector('[data-row="temp.dt"]').hidden && !document.querySelector('[data-row="temp.climate"]').hidden && !document.querySelector('[data-row="temp.Tset"]').hidden), 'AASHTO: climate and T_set shown, ±Δt hidden');
await ready(p); await tab(p, 'thm');
const tt = await p.evaluate(() => { const t = document.querySelector('#out [data-thm=table]'); return t ? t.innerText : ''; });
ok(/\+Δt \(warming\)\t52\t-360\t/.test(tt) && /−Δt \(cooling\)\t-68\t483\t/.test(tt), 'Temperature tab: +52 °F → h −360 kip; −68 °F → h +483 kip');
ok(/\t-29\.76\t/.test(tt) && /\t38\.78\t/.test(tt), 'midspan cable and truss: −29.76 in (warming) / +38.78 in (cooling), + up');
const mt = await p.evaluate(() => { const t = document.querySelector('#out [data-thm=move]'); return t ? t.innerText : ''; });
ok(/Main span\t2,150\.0\t8\.72\t11\.40\t20\.12/.test(mt), 'end movements: main span 8.72 / 11.40 / 20.12 in');
ok(await p.evaluate(() => document.querySelectorAll('#out .fig svg').length >= 2 && ['st-tm.rng', 'st-tm.dp', 'st-tm.dn', 'st-tm.hp', 'st-tm.hn', 'st-tm.mvp', 'st-tm.mvn'].every(id => document.getElementById(id))), 'deflection and moment diagrams; worked: table range, ±Δt, h±, movements');
ok(/Table 3\.12\.2\.1-1/.test(await outText(p)), 'cites Table 3.12.2.1-1');
await tab(p, 'cab'); ok(await p.evaluate(() => { const t = document.querySelector('#cabStg [data-stg=temp]'); return !!t && /warming/.test(t.innerText) && /cooling/.test(t.innerText); }), 'Cable stages: "DL ± temp" rows');
await tab(p, 'calc'); ok(/7\. Temperature/i.test(await outText(p)), 'Calculations: section 7');
await tab(p, 'rpt'); ok(await p.evaluate(() => /§7b Temperature/.test(document.getElementById('out').innerText) && !!document.querySelector('#out [data-thm=move]')), 'Report §7b');
await p.setViewportSize({ width: 390, height: 800 }); await tab(p, 'thm'); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.documentElement.scrollWidth <= 391), '390 px: no sideways page scroll');
ok(!B.errs.length, 'no console errors' + (B.errs.length ? ': ' + B.errs.join(' | ') : ''));
await B.b.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
