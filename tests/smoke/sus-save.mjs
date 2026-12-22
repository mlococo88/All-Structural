#!/usr/bin/env node
// Suspension Bridge Deflection Theory: the standard save (SSAVE, 2026-12-19, engineer: "save like all the other apps").
//   1. tests/smoke/project-library.mjs --tool sus (A = origin/main, B = working tree): results identical on load, after a change and on
//      main's autosave; Undo / Redo / Ctrl+Z / Ctrl+Y (a view change is not a step); Saved projects dialog rename / duplicate / delete /
//      open, a refused write leaves storage unchanged.
//   2. here, A vs B: the old Export JSON file ({ app: 'susbridge', v: 1, model } with fields missing, as an older file) imports with
//      identical results; Export JSON writes the same text as main.
//   3. B: Save as, New, reload (the saved project is found again by content: chip "saved"), open it from the Saved projects dialog;
//      the autosave keys susbridge.v1.model / susbridge.v1.ui keep their format; the list item is { savedAt, model }.
//   node tests/smoke/sus-save.mjs [--a origin/main]
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { openPage, REPO, diff } from '../lib.mjs';
import { TOOLS, stdSave, openSavedList } from './project-library.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const REF = arg('a', 'origin/main');
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok   ' : '  FAIL ') + m); if (!c) fails++; return c; };
const T = TOOLS.sus;

// 1. the shared project-library run for this tool
const here = path.dirname(fileURLToPath(import.meta.url));
const r = spawnSync(process.execPath, [path.join(here, 'project-library.mjs'), '--tool', 'sus', '--a', REF], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
process.stdout.write(r.stdout.split('\n').map(l => l && '  | ' + l).join('\n') + '\n'); if (r.stderr) process.stdout.write(r.stderr);
ok(r.status === 0, 'project-library.mjs --tool sus: save, reopen from the library, undo / redo, main\'s autosave, dialog');

// A: the whole tree at REF
const sha = execFileSync('git', ['-C', REPO, 'rev-parse', '--short', REF], { encoding: 'utf8' }).trim();
const ADIR = path.join(os.tmpdir(), 'allstruct-tests', 'tree-' + sha);
if (!fs.existsSync(path.join(ADIR, '.done'))) { fs.mkdirSync(ADIR, { recursive: true }); execFileSync('sh', ['-c', `git -C "${REPO}" archive ${sha} | tar -x -C "${ADIR}"`]); fs.writeFileSync(path.join(ADIR, '.done'), sha); }
const FA = path.join(ADIR, T.file), FB = path.join(REPO, T.file);
const same = (a, b, m) => { [a, b] = T.norm(a, b); const d = diff(a, b); ok(!d.length, m + (d.length ? ` (${d.length} differences, first: ${JSON.stringify(d.slice(0, 2)).slice(0, 300)})` : '')); };
const run = async (file, o) => { const s = await openPage(file, { vw: 1280, vh: 900, ...o }); await T.ready(s.p); await s.p.waitForTimeout(700); return s; };

// 2. old file import and Export JSON, A vs B
const OLD = { app: 'susbridge', v: 1, model: { v: 1, title: 'Old file', geom: { L: 1800, L1: 600, L2: 650, f: 180, sideSusp: true, hT: 190, hA1: 20, hA2: 25, Lb1: 150, db1: 60, Lb2: 150, db2: 60, s: 50 },
  cable: { Ac: 380, Ec: 28000, wc: 1.5 }, deck: { wd: 7.5 }, live: { type: 'HL93', DF: 1, IM: 33 }, view: { X: 900, dir: 1 } } };   // no cable.str, hanger, truss, temp, il: older-file fields filled by the defaults
const oldFile = path.join(os.tmpdir(), 'allstruct-tests', 'sus-old.json'); fs.mkdirSync(path.dirname(oldFile), { recursive: true }); fs.writeFileSync(oldFile, JSON.stringify(OLD, null, 1));
const importOld = async p => { await p.setInputFiles('#fImport', oldFile); await p.waitForTimeout(1200); };
const exportText = async p => { const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => document.getElementById('bExport').click())]); return fs.readFileSync(await dl.path(), 'utf8'); };
const A = await run(FA), B = await run(FB);
await importOld(A.p); await importOld(B.p);
const ra = await T.results(A.p), rb = await T.results(B.p);
same(ra, rb, 'old Export JSON file imported: results identical to main');
ok(rb.M.title === 'Old file' && rb.M.geom.L === 1800, 'old file: its inputs are on screen');
const ea = await exportText(A.p), eb = await exportText(B.p);
const strip = t => { const j = JSON.parse(t); ['prof', 'grade', 'Lvc'].forEach(k => delete j.model.geom[k]); ['src', 'climate', 'Tset', 'alpha', 'brg'].forEach(k => delete j.model.temp[k]); delete j.model.tower; if (j.model.il) delete j.model.il.gov; if (j.model.truss) delete j.model.truss.fb; return JSON.stringify(j); };   // VPRF (2026-12-19): new profile fields
ok(strip(ea) === strip(eb) && JSON.parse(eb).app === 'susbridge' && JSON.parse(eb).v === 1, 'Export JSON: the same file as main ({ app: \'susbridge\', v: 1, model }; model plus the new profile fields)');
const errA = A.errs.slice(); await A.b.close();

// 3. B: Save as, New, reload, open from the dialog
const p = B.p;
ok(await stdSave(p, 'Old bridge'), 'Save as "Old bridge" through the standard save');
const L = await p.evaluate(() => ({ list: localStorage.getItem('susbridge.v1.projects'), auto: localStorage.getItem('susbridge.v1.model'), ui: localStorage.getItem('susbridge.v1.ui') }));
const item = JSON.parse(L.list)['Old bridge'];
ok(item && item.savedAt && item.model && item.model.title === 'Old file' && JSON.stringify(item.model) === L.auto, 'list item = { savedAt, model } with the model the autosave holds');
ok(JSON.parse(L.auto).geom && (L.ui == null || JSON.parse(L.ui).inTab !== undefined), 'autosave keys susbridge.v1.model / .ui: same formats');
ok(await p.evaluate(() => /saved/.test(document.querySelector('[data-sp=chip]').textContent) && /Old bridge/.test(document.querySelector('[data-sp=chip]').textContent)), 'header chip: "Old bridge" · saved');
await p.evaluate(() => { document.querySelector('[data-sp=chip]').click(); }); await p.waitForTimeout(300);
ok(await p.evaluate(() => !document.querySelector('[data-ip=proj]').hidden && !!document.querySelector('#susSaveHost [data-sp=card]')), 'chip click: the Project tab with the "Save and open" card');
await p.evaluate(() => document.querySelector('[data-sp=card] [data-sp=new]').click()); await p.waitForTimeout(1200);
ok((await T.results(p)).M.title !== 'Old file', 'New: the example bridge');
await p.reload(); await T.ready(p); await p.waitForTimeout(900);
ok(await p.evaluate(() => /not saved/.test(document.querySelector('[data-sp=chip]').textContent)), 'after reload: the example is not a saved project');
await openSavedList(p); await p.waitForSelector('dialog.spLib[open]');
await p.click('dialog.spLib [data-spa=open][data-n="Old%20bridge"]'); await p.waitForTimeout(1200);
same(await T.results(p), rb, 'opened from the Saved projects dialog: results of the saved project');
await p.reload(); await T.ready(p); await p.waitForTimeout(900);
ok(await p.evaluate(() => /Old bridge/.test(document.querySelector('[data-sp=chip]').textContent) && / saved/.test(document.querySelector('[data-sp=chip]').textContent)), 'after reload: the open project found again by content (chip "Old bridge" · saved)');
const extra = B.errs.filter(e => !errA.includes(e)); ok(!extra.length, 'no console errors beyond main\'s' + (extra.length ? ': ' + extra.join(' | ') : ''));
await B.b.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS'); process.exit(fails ? 1 : 0);
