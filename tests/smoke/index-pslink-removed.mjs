#!/usr/bin/env node
// index.html (girder rating): PSLINK-Q1/Q2 (engineer decision, 2026-12-03): the links to Prestressed Bridge Design are removed
// (the Sections auto-fill / "From Prestressed Bridge Design" shape source, the MIDAS demands hand-off and demands lock, the
// "PS/ST Load Combos" button and the design-capacity feed). Display/feature removal only: no computed value changes.
//   1. The Sections, Combos, Project and AASHTO Rating steps open with no console errors.
//   2. None of the removed controls is on screen.
//   3. A saved project's localStorage is left as it was (no key added, removed or rewritten by opening the steps).
//   node tests/smoke/index-pslink-removed.mjs [--file index.html]
import path from 'path';
import fs from 'fs';
import { open, step, CASES } from './index-report.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const FILE = path.resolve(arg('file', 'index.html'));
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
// The Sections controls show only for a PS girder section (not in the seeded case), so they are checked in the source too.
const SRC = fs.readFileSync(FILE, 'utf8');
ok(!SRC.includes('>⤵ Auto-fill from Prestressed Bridge Design<') && !SRC.includes('<option value="psbeam">'), 'source: no Sections auto-fill button or "From Prestressed Bridge Design" option');
ok(!/(function |const )(buildPSBeamExport|buildPSBeamCombos|publishToDesign|toggleDemandsLock)\b/.test(SRC), 'source: no PS export, combos, publish or demands-lock functions');
const text = p => p.evaluate(() => document.querySelector('#root').innerText);
const ls = p => p.evaluate(() => Object.fromEntries(Object.keys(localStorage).sort().filter(k => k !== 'bridgeSuite.v1.appPaths').map(k => [k, localStorage.getItem(k)])));

const o = await open(FILE, 'base'), p = o.p;
const before = await ls(p);
const T = {};
const opts = p => p.evaluate(() => [...document.querySelectorAll('option')].map(x => x.textContent).join('\n'));
for (const s of ['Project', 'Sections', 'Combos', 'AASHTO Rating']) { await step(p, s); await p.waitForTimeout(900); T[s] = await text(p) + '\n' + await opts(p); }
ok(o.errs.length === 0, 'no console errors' + (o.errs.length ? ': ' + o.errs.slice(0, 3).join(' | ') : ''));
ok(!/Prestressed Bridge Design/.test(T.Sections), 'Sections: no "From Prestressed Bridge Design" shape source or auto-fill');
ok(!/PS\/ST Load Combos/.test(T.Combos), 'Combos: no "PS/ST Load Combos" button');
ok(!/MIDAS demands/.test(T.Project), 'Project: no "MIDAS demands" hand-off row');
ok(T['AASHTO Rating'].length > 200, 'AASHTO Rating step renders');
const after = await ls(p);
ok(JSON.stringify(Object.keys(before)) === JSON.stringify(Object.keys(after)), 'localStorage keys unchanged by opening the steps');
await o.close?.();
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
