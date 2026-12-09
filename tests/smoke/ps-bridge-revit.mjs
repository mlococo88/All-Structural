#!/usr/bin/env node
// Browser smoke test of the PS Bridge "Export to Revit" card (REVX-2 / REVX-3, the Steel Bridge app's; apps/ps-bridge ui/view3d.js,
// engine/revitexport.js, shared/revit-export.js, shared/revit-dyn.js),
// headless Chromium with three.js served from tests/libs:
//   1. 3D view tab: the card opens; with the elevation blank the download is refused with the message;
//   2. with tag PB7 and elevation 250 ft: a model file is downloaded, of the all-structural-revit-model format v1, ASCII only, tag PB7,
//      the deck top at 250.000 ft, one component per girder (S<span>_G<line>); the Dynamo graph = the repo's .dyn; the tag and elevation
//      are kept after a reload;
//   0 console errors.
//   node tests/smoke/ps-bridge-revit.mjs
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const t0 = Date.now();
const { b, p, errs, blocked } = await openPage(path.join(REPO, 'apps/ps-bridge/index.html'), { vw: 1400, vh: 1000 });
try {
  await p.waitForSelector('#tabBar [data-otab="3d"]');
  await p.click('#tabBar [data-otab="3d"]');
  await p.waitForSelector('#v3d-rvt summary');
  await p.click('#v3d-rvt summary');
  await p.fill('#v3d_rtag', 'PB7'); await p.fill('#v3d_relev', '');
  await p.click('#v3d_rvt');
  await p.waitForFunction(() => /Not exported/.test(document.querySelector('#v3d-rvt-msg').textContent));
  const m0 = await p.evaluate(() => document.querySelector('#v3d-rvt-msg').textContent);
  assert.match(m0, /top of deck elevation/);
  await p.fill('#v3d_relev', '250'); await p.press('#v3d_relev', 'Tab');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#v3d_rvt')]);
  const fn = dl.suggestedFilename(), txt = fs.readFileSync(await dl.path(), 'utf8'), D = JSON.parse(txt);
  assert.ok(/_PB7_revit\.json$/.test(fn), fn); assert.ok(/^[\x00-\x7e]*$/.test(txt), 'ASCII only');
  assert.equal(D.format, 'all-structural-revit-model'); assert.equal(D.version, 1); assert.equal(D.project.tag, 'PB7');
  const deck = D.components.find(c => c.id === 'DECK'), zTop = Math.max(...deck.polys[0].v.map(v => v[2]));
  assert.ok(Math.abs(zTop - 250) < 1e-6, `deck top ${zTop}`);
  const nG = await p.evaluate(() => window.PSB3DUI.geom(window.PSBModel.importJSON(localStorage.getItem('psb2.project.current') || window.PSBModel.exportJSON(window.PSBModel.newProject())).project).girders.length);
  assert.equal(D.components.filter(c => /^S\d+_G\d+$/.test(c.id)).length, nG); assert.ok(nG > 0);
  const m1 = await p.evaluate(() => document.querySelector('#v3d-rvt-msg').textContent); assert.match(m1, /Downloaded \(placed flat\): \d+ girders/);
  // REVX-3: the Dynamo graph, byte for byte the repo's tools/revit/AllStructural_Build.dyn
  { const [dd] = await Promise.all([p.waitForEvent('download'), p.click('#v3d_rdyn')]); assert.equal(dd.suggestedFilename(), 'AllStructural_Build.dyn');
    assert.equal(fs.readFileSync(await dd.path(), 'utf8'), fs.readFileSync(path.join(REPO, 'tools/revit/AllStructural_Build.dyn'), 'utf8'), '.dyn downloaded = repo file');
    assert.match(await p.evaluate(() => document.querySelector('#v3d-rvt-msg').textContent), /Downloaded the Dynamo graph/); }
  await p.reload(); await p.waitForSelector('#tabBar [data-otab="3d"]'); await p.click('#tabBar [data-otab="3d"]'); await p.waitForSelector('#v3d_rtag');
  const kept = await p.evaluate(() => [document.querySelector('#v3d_rtag').value, document.querySelector('#v3d_relev').value, document.querySelector('#v3d-rvt').open]);
  assert.deepEqual(kept, ['PB7', '250', true]);
  assert.deepEqual(errs, [], 'console errors');
  console.log(`ok  Export to Revit: refused without an elevation; ${fn} ${(txt.length / 1e6).toFixed(2)} MB, ${D.components.length} pieces, ${D.instances.length} placed sets; .dyn; tag and elevation kept; 0 console errors (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  if (blocked.size) console.log('    blocked requests:', [...blocked].join(', '));
} catch (e) {
  console.log('FAIL', e.message, '\n console errors:', errs.slice(0, 5)); process.exitCode = 1;
} finally { await b.close(); }
