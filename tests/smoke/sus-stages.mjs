#!/usr/bin/env node
// Suspension Bridge Deflection Theory: cable stages (STG, 2026-12-19; engineer: "cable geometry and load at different stages, cable only,
// cable plus DL, then final"; final = DL + live load; table + overlaid drawing).
//   1. A = origin/main vs B = working tree: model, load case, envelopes and the Cable tension table identical (the card only adds output).
//   2. B, the example bridge: Cable tab card "Cable stages": the summary table (H 4,268 / 24,000 / 24,000 + h kip; main sag 187.44 /
//      200.00 ft), stage 2 = the Cable tension table's T dead, stage 3 = its T DL + LL; the drawing with three cable shapes, the roadway
//      and a legend; the hanger table (stage 1 main hanger at X = 1,250 ft: 69.42 ft); the worked link opens the Calculations step;
//      Calculations section 6 and Report §7a; no console errors; 390 px: no sideways page scroll.
//   node tests/smoke/sus-stages.mjs [--a origin/main]
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { openPage, REPO, diff } from '../lib.mjs';
import { TOOLS } from './project-library.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const REF = arg('a', 'origin/main'), FILE = 'Suspension Bridge Deflection Theory.html';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; return c; };
const sha = execFileSync('git', ['-C', REPO, 'rev-parse', '--short', REF], { encoding: 'utf8' }).trim();
const ADIR = path.join(os.tmpdir(), 'allstruct-tests', 'tree-' + sha);
if (!fs.existsSync(path.join(ADIR, '.done'))) { fs.mkdirSync(ADIR, { recursive: true }); execFileSync('sh', ['-c', `git -C "${REPO}" archive ${sha} | tar -x -C "${ADIR}"`]); fs.writeFileSync(path.join(ADIR, '.done'), sha); }
const NEW = ['prof', 'grade', 'Lvc'];   // roadway-profile fields of #2104 (absent on main until it merges)
const ready = p => p.waitForFunction(() => window.__sus && window.__sus.ENV && /^Envelopes up to date/.test(document.getElementById('autoMsg').textContent), null, { timeout: 60000 });
const tab = async (p, t) => { await p.evaluate(t => document.querySelector(`#tabBar [data-ot="${t}"]`).click(), t); await p.waitForTimeout(500); };
const open = async (file, o) => { const s = await openPage(file, { vw: 1280, vh: 900, ...o }); await ready(s.p); await s.p.waitForTimeout(400); return s; };
const tensionTable = p => p.evaluate(() => { const t = [...document.querySelectorAll('#out table.tbl')].find(x => /T dead \(kip\)/.test(x.innerText)); return t ? t.innerText : ''; });
async function results(p) {
  const r = await p.evaluate(() => { const S = window.__sus, seen = new WeakSet(); return JSON.parse(JSON.stringify({ calc: S.calc || '', M: S.M, CASE: S.CASE, ENV: S.ENV }, (k, v) => typeof v === 'number' && !isFinite(v) ? String(v) : v && typeof v === 'object' ? (seen.has(v) ? '[cycle]' : (seen.add(v), v)) : v)); });
  NEW.forEach(k => delete r.M.geom[k]); ['src', 'climate', 'Tset', 'alpha', 'brg'].forEach(k => delete r.M.temp[k]); delete r.M.tower; if (r.M.il) delete r.M.il.gov; if (r.M.truss) delete r.M.truss.fb; await tab(p, 'cab'); r.tension = await tensionTable(p); return r;   // THM fields
}

// 1. A vs B
const A = await open(path.join(ADIR, FILE)), B = await open(path.join(REPO, FILE));
const ra = await results(A.p), rb = await results(B.p), d = diff(...TOOLS.sus.norm(ra, rb));
ok(!d.length && ra.tension.length > 100, 'example: model, load case, envelopes and the Cable tension table identical to main' + (d.length ? ` (${d.length} differences, first ${JSON.stringify(d[0]).slice(0, 300)})` : ''));
const errA = A.errs.slice(); await A.b.close();

// 2. B: the card
const p = B.p;
const card = await p.evaluate(() => { const c = document.getElementById('cabStg'); if (!c) return null; const t = c.querySelector('[data-stg=table]'), svg = c.querySelector('[data-stg=svg]');
  return { table: t ? t.innerText : '', lines: svg ? svg.querySelectorAll('polyline').length : 0, legend: (c.querySelector('.legend') || { innerText: '' }).innerText, hangers: c.querySelectorAll('[data-stg=hangers] tr').length,
    stg: (() => { const R = window.__sus.STG; return { H: R.stages.map(s => s.H), sag: R.stages.map(s => s.mid[0].sag), T: R.stages.map(s => s.rows.map(r => r.T)) }; })() }; });
ok(!!card, 'Cable tab: the "Cable stages" card (#cabStg)');
ok(card && /4,268/.test(card.table) && /24,000/.test(card.table) && /187\.44/.test(card.table) && /200\.00/.test(card.table) && /12\.56/.test(card.table), 'summary table: H 4,268 / 24,000 kip, main sag 187.44 / 200.00 ft, rise 12.56 ft');
ok(card && Math.abs(card.stg.H[0] - 4268.07) < 0.05 && Math.abs(card.stg.sag[0] - 187.438) < 0.001, 'stage 1: H₁ = 4,268.07 kip, f₁ = 187.438 ft (the engine test\'s hand check)');
const tt = await tensionTable(p);
const TD = [...tt.matchAll(/\n[^\n\t]+\t[\d.]+\t[\d.]+\t([\d,]+)\t[\d.]+\t([\d,]+)/g)].map(x => [Number(x[1].replace(/,/g, '')), Number(x[2].replace(/,/g, ''))]);
ok(TD.length >= 6 && TD.every((r, j) => Math.round(card.stg.T[1][j]) === r[0] && Math.round(card.stg.T[2][j]) === r[1]), 'stage 2 tensions = the Cable tension table\'s T dead, stage 3 = its T DL + LL (' + TD.length + ' points)');
ok(card && card.lines === 4 && /1\. Cable only/.test(card.legend) && /3\. Dead \+ live load/.test(card.legend) && /roadway/.test(card.legend), 'drawing: three cable shapes and the roadway, with a legend');
ok(card && card.hangers - 1 === 69, 'hanger table: one row per hanger (' + (card && card.hangers - 1) + ' = 15 + 39 + 15)');
ok(await p.evaluate(() => [...document.querySelectorAll('#cabStg [data-stg=hangers] tr')].some(tr => /^Main span\t\d+\t1,250\.0\t69\.42/.test(tr.innerText))), 'hanger at X = 1,250 ft: stage 1 69.42 ft');
await p.evaluate(() => [...document.querySelectorAll('#cabStg a[data-goto=calc]')].pop().click()); await p.waitForTimeout(600);
ok(await p.evaluate(() => { const e = document.getElementById('st-stg.p'); return !!e && document.querySelector('#tabBar [data-ot=calc]').getAttribute('aria-selected') === 'true'; }), 'the worked link opens Calculations at the stage-1 steps');
ok(await p.evaluate(() => ['stg.P', 'stg.Q', 'stg.a', 'stg.h1', 'stg.H1', 'stg.f1', 'stg.r', 'stg.y1', 'stg.T1', 'stg.H3', 'stg.f3'].every(id => document.getElementById('st-' + id))), 'Calculations: stage steps (P, Q, a, h₁, H₁, f₁, r, Y₁, T₁, H₃, f₃)');
await tab(p, 'rpt');
ok(await p.evaluate(() => /§7a Cable stages/.test(document.getElementById('out').innerText) && !!document.querySelector('#out [data-stg=svg]') && !!document.getElementById('st-stg.h1')), 'Report §7a: table, drawing and the worked steps');
await p.setViewportSize({ width: 390, height: 800 }); await tab(p, 'cab'); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.documentElement.scrollWidth <= 391), '390 px: no sideways page scroll');
const extra = B.errs.filter(e => !errA.includes(e)); ok(!extra.length, 'no console errors beyond main\'s' + (extra.length ? ': ' + extra.join(' | ') : ''));
await B.b.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
