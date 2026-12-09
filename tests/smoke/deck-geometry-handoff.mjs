#!/usr/bin/env node
// Browser test of the deckGeometry hand-off (DKG, 2026-12-09; HANDOFF.md §4.18): Bridge Geometry -> Steel Bridge (apps/steel-bridge), and the
// Export to Revit placed by it. Headless Chromium, one browser storage for both pages.
//   1. Bridge Geometry: a bridge built to match the Steel Bridge default project (straight alignment due East from E 760000, N 2950000, a
//      +1.0 % / -0.5 % profile with a 200 ft vertical curve, supports at 11+00, 12+10, 13+50, 14+60 (110-140-110 ft), square, girders at
//      -19 … 19 ft, deck edges ±22.25 ft, 2 % crown); "Send to Steel / Prestressed Bridge" (its confirm accepted) writes bridgeSuite.v1.deckGeometry,
//      3 spans, 5 girders; nothing before the click.
//   2. Steel Bridge (the default project): Project tab, Hand-offs: the row shows "new data"; Pull -> the dialog lists the checks with no
//      refusal; "Store the deck geometry" -> P.deckGeo with 3 spans, the row's "Last received" names Bridge Geometry, the marker is cleared.
//   3. 3D view, Export to Revit: "Place by Bridge Geometry" ticked and the elevation box disabled; the file has the frame header
//      (x0, y0 = the first deck point sent, rounded to 100 ft) and the deck's top at Bridge Geometry's elevations (between the lowest and highest top of deck sent, within
//      0.001 ft); the message says "placed by Bridge Geometry". Unticked: the elevation box is enabled and the note says flat.
//   0 console errors in both pages.
//   node tests/smoke/deck-geometry-handoff.mjs
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SEED } from './sbd-seed.mjs';

const t0 = Date.now(), NS = 'bridgeSuite.v1.';
const { b, ctx, p, errs } = await openPage(path.join(REPO, 'Bridge Geometry.html'), { vw: 1400, vh: 1000, ls: { ...SBD_SEED } });
try {
  await p.waitForFunction(() => typeof applyProject === 'function' && typeof bgdgBuild === 'function');
  assert.equal(await p.evaluate(ns => localStorage.getItem(ns + 'deckGeometry'), NS), null, 'nothing sent on load');
  await p.evaluate(() => { const pr = _exProj('Smoke DKG', { ELEMS: [{ type: 'tan', L: 600, R: 0, Rin: 0, Rout: 0, curveMode: 'L', deltaStr: '' }],
      VPIS: [{ sta: 1000, elev: 100, L: 0 }, { sta: 1250, elev: 102.5, L: 200 }, { sta: 1600, elev: 100.75, L: 0 }], GIRDERS: [-19, -9.5, 0, 9.5, 19],
      UNITS: [_exUnit('abut', 'Abut 1', 1100, 0), _exUnit('pier', 'Pier 1', 1210, 0), _exUnit('pier', 'Pier 2', 1350, 0), _exUnit('abut', 'Abut 2', 1460, 0)],
      scalars: _exScalars({ nspans: '3', edge_l: '-22.25', edge_r: '22.25', curb_l: '-20.75', curb_r: '20.75' }) });
    applyProject(JSON.parse(JSON.stringify(pr))); });
  await p.waitForTimeout(500);
  await p.click('.tab[data-tab="project"], [data-tab="project"]').catch(() => {});
  await p.evaluate(() => document.getElementById('bgdg_send').click());
  await p.waitForFunction(ns => !!localStorage.getItem(ns + 'deckGeometry'), NS);
  const pl = await p.evaluate(ns => JSON.parse(localStorage.getItem(ns + 'deckGeometry')), NS);
  assert.equal(pl._schema, 'bridge-deck-geometry'); assert.equal(pl.spans.length, 3); assert.deepEqual(pl.spans[0].girders, [-19, -9.5, 0, 9.5, 19]);
  pl.spans.forEach((s, k) => s.L.forEach(L => assert.ok(Math.abs(L - [110, 140, 110][k]) < 1e-6, `span ${k + 1} L ${L}`)));
  const zs = [].concat(...pl.spans.map(s => s.pts.map(q => q[2]))), zLo = Math.min(...zs), zHi = Math.max(...zs);
  assert.deepEqual(errs, [], 'Bridge Geometry console errors');

  const q = await ctx.newPage(), errs2 = [];
  q.on('console', m => { if (m.type() === 'error') errs2.push(m.text().slice(0, 300)); }); q.on('pageerror', e => errs2.push('pageerror: ' + e.message));
  q.on('dialog', d => d.accept());
  await q.goto('file://' + path.join(REPO, 'apps/steel-bridge/index.html'));
  await q.waitForSelector('#inTabs [data-itab="proj"]'); await q.click('#inTabs [data-itab="proj"]'); await q.waitForSelector('[data-ho="dgPull"]');
  assert.equal(await q.evaluate(() => !document.querySelector('[data-ho-dgnew]').hidden), true, 'new data marker');
  await q.click('[data-ho="dgPull"]'); await q.waitForSelector('#sbdHoDlg [data-hod="apply"]');
  const dtxt = await q.evaluate(() => document.getElementById('sbdHoDlg').textContent);
  assert.doesNotMatch(dtxt, /Cannot pull/); assert.match(dtxt, /Span 2 length/);
  await q.click('#sbdHoDlg [data-hod="apply"]'); await q.waitForTimeout(300);
  const dg = await q.evaluate(() => JSON.parse(localStorage.getItem('sbd2.project.current')).deckGeo);
  assert.equal(dg.spans.length, 3); assert.equal(dg.source.producer, 'Bridge Geometry');
  await q.click('#inTabs [data-itab="proj"]'); await q.waitForSelector('[data-ho="dgDrop"]');
  assert.match(await q.evaluate(() => document.getElementById('sbdHo').textContent), /Last received: pulled from Bridge Geometry/);
  assert.equal(await q.evaluate(() => document.querySelector('[data-ho-dgnew]').hidden), true, 'marker cleared');

  await q.click('#tabBar [data-otab="3d"]'); await q.waitForSelector('#v3d-rvt summary'); await q.click('#v3d-rvt summary');
  assert.deepEqual(await q.evaluate(() => [document.querySelector('#v3d_rplace').checked, document.querySelector('#v3d_relev').disabled]), [true, true]);
  await q.fill('#v3d_rtag', 'DKG1');
  const [dl] = await Promise.all([q.waitForEvent('download'), q.click('#v3d_rvt')]);
  const D = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  const p00 = pl.spans[0].pts[0]; assert.equal(D.project.frame.x0, Math.round(p00[0] / 100) * 100); assert.equal(D.project.frame.y0, Math.round(p00[1] / 100) * 100);   // the first deck point rounded to 100 ft
  const dz = D.components.find(c => c.id === 'DECK').polys[0].v.map(v => v[2]), top = Math.max(...dz);
  assert.ok(top <= zHi + 1e-3 && top >= zLo - 1e-3, `deck top ${top} in [${zLo}, ${zHi}]`);
  assert.match(await q.evaluate(() => document.querySelector('#v3d-rvt-msg').textContent), /placed by Bridge Geometry/);
  await q.click('#v3d_rplace');
  assert.deepEqual(await q.evaluate(() => [document.querySelector('#v3d_rplace').checked, document.querySelector('#v3d_relev').disabled, /Placement: flat/.test(document.getElementById('v3d-rvt').textContent)]), [false, false, true]);
  assert.deepEqual(errs2, [], 'Steel Bridge console errors');
  console.log(`ok  deck geometry: Bridge Geometry sent 3 spans (${pl.spans.reduce((a, s) => a + s.pts.length, 0)} points, top of deck ${zLo.toFixed(2)}-${zHi.toFixed(2)} ft); Steel Bridge pulled it; Revit file placed (deck top ${top.toFixed(3)} ft); 0 console errors (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
} catch (e) {
  console.log('FAIL', e.message, '\n console errors:', errs.slice(0, 5)); process.exitCode = 1;
} finally { await b.close(); }
