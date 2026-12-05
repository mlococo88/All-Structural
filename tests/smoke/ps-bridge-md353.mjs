#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), MD353 (2026-12-05): MassDOT superimposed DC and pedestrian load by beam class. Headless Chromium,
// file://. A 7-girder MassDOT project, distributed dead load: 1. the Loads tab shows the note #dlMdNote (MassDOT 3.5.3, the class of each
// girder) and the table rows "MassDOT 3.5.3 by beam class"; 2. the same project as AASHTO: no note; 3. 0 console errors.
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs } = await openPage(FILE, { vw: 1280, vh: 1000, dsf: 1 });
const seed = (owner, method) => p.evaluate(([owner, method]) => { localStorage.clear(); const P = PSBModel.newProject(); P.base.owner = owner;
  Object.assign(P.xs, { nb: 7, bays: [9, 9, 9, 9, 9, 9], ohL: 3.5, ohR: 3.5 });
  P.xs.dl = { mode: 'distributed', method, barL: { bw: 1.5, w: 0.5 }, barR: { bw: 1.5, w: 0.5 }, swL: { w: 0, t: 0 }, swR: { w: 0, t: 0 }, fws: 0, extra: [] };
  localStorage.setItem('psb2.project.current', PSBModel.exportJSON(P)); }, [owner, method]);
const openLds = async () => { await p.reload(); await p.waitForSelector('#tabBar [data-otab]', { timeout: 90000 });
  await p.evaluate(() => document.querySelector('#tabBar [data-otab="lds"]').click()); await p.waitForTimeout(800); };
try {
  await p.waitForSelector('#tabBar [data-otab]');
  await seed('MassDOT', 'massdot'); await openLds();
  const t = await p.evaluate(() => { const e = document.getElementById('dlMdNote'); return e ? e.textContent : null; });
  assert.ok(t, 'note present'); assert.match(t, /3\.5\.3/); assert.match(t, /interior/i);
  ok('MassDOT: the by-class note on the Loads tab');
  assert.match(await p.evaluate(() => document.body.innerText), /MassDOT 3\.5\.3 by beam class/); ok('MassDOT: table rows by beam class');
  await seed('AASHTO', 'pilecap'); await openLds();
  assert.equal(await p.evaluate(() => !!document.getElementById('dlMdNote')), false); ok('AASHTO: no note');
  assert.deepEqual(errs, [], 'console errors'); ok('0 console errors');
  console.log(`\n${n} passed`);
} finally { await b.close(); }
