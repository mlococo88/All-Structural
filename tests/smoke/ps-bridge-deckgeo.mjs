#!/usr/bin/env node
// PS Bridge (apps/ps-bridge/index.html), DKG (2026-12-09; HANDOFF.md §4.18): the deck geometry from Bridge Geometry, this app as a second
// receiver of bridgeSuite.v1.deckGeometry (the Steel Bridge app's channel; tests/smoke/deck-geometry-handoff.mjs sends it from Bridge
// Geometry itself). Headless Chromium, file://, one localStorage:
//   1. nothing on the channel: the Hand-offs card's row says none received; Pull says nothing has been sent;
//   2. a payload for the default project published as Bridge Geometry publishes it (BridgeXfer.publish): the row shows "new data"; Pull ->
//      the confirm lists the checks; accepted -> the saved project has deckGeo (its spans as sent, source Bridge Geometry, via shared
//      browser storage), the marker .deckGeometry.adopted.psbridge set, "new data" gone, the row names Bridge Geometry;
//   3. a payload with another span count: refused, nothing changed;
//   4. the 3D view's Export to Revit: "Place by Bridge Geometry" ticked, the elevation box disabled, the file placed (frame origin, the
//      deck top at the sent elevation), the message says so; unticked: flat at the entered elevation;
//   5. the report's Project section: the "Deck geometry" row (its source; used only to place the Revit model);
//   6. Stop using (confirm) -> deckGeo gone;
//   0 console errors.
//   node tests/smoke/ps-bridge-deckgeo.mjs
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const FILE = path.join(REPO, 'apps/ps-bridge/index.html'), t0 = Date.now();
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const { b, p, errs, dialogs } = await openPage(FILE, { vw: 1400, vh: 1000 });
try {
  await p.waitForFunction(() => window.PSBHandoffUI && window.PSBDeckGeo && document.querySelector('#inTabs [data-itab="proj"]') && document.getElementById('out').innerText.length > 50, null, { timeout: 120000 });
  await p.click('#inTabs [data-itab="proj"]'); await p.waitForSelector('#psbHo [data-ho="dgPull"]');
  const click = async a => { const d0 = dialogs.length; await p.click(`#psbHo [data-ho="${a}"]`); await p.waitForTimeout(500); return dialogs.slice(d0); };
  const saved = () => p.evaluate(() => PSBModel.load(localStorage).project.deckGeo || null);
  assert.match(await p.textContent('#psbHo'), /Last received:\s*none/); let d = await click('dgPull'); assert.match(d.at(-1) || '', /Nothing has been sent yet/); ok('nothing sent: none received; Pull says so');
  // a payload for this project (its spans, girders at the bays about the centre, the deck edges), as Bridge Geometry publishes it
  const pub = spans => p.evaluate(sp => { const P = PSBModel.load(localStorage).project, ys = [0]; P.xs.bays.forEach(x => ys.push(ys[ys.length - 1] + +x)); const c = ys[ys.length - 1] / 2;
    const gw = ys.map(y => y - c), eL = -c - +P.xs.ohL, eR = c + +P.xs.ohR; let t0 = 0;
    const S = sp.map((L, k) => { const cols = [eL, ...gw, eR], n = Math.ceil(L / 5), pts = []; for (let r = 0; r <= n; r++) cols.forEach(w => { const t = t0 + L * r / n; pts.push([1000 + t, 5000 - w, 100 + 0.01 * t - 0.02 * Math.abs(w)]); });
      t0 += L; return { from: `S${k}`, to: `S${k + 1}`, girders: gw, edges: [eL, eR], crown: [0, 0, 0], cols, gi: gw.map((_, i) => i + 1), n, L: gw.map(() => L), pts, seats: gw.map(() => [null, null]) }; });
    return BridgeXfer.publish('deckGeometry', { _schema: 'bridge-deck-geometry', schemaVersion: 1, units: { plan: 'ft', elev: 'ft', offset: 'ft', depth: 'in', skew: 'deg' }, coords: { x: 'Easting', y: 'Northing' },
      surface: 'top of concrete deck', supports: sp.concat([0]).map((_, i) => ({ name: `S${i}`, sta: 0, skew: 0 })), depths: { slab: 8 }, notes: ['smoke'], spans: S }, 'Bridge Geometry', 'Bridge Geometry.html'); },
    spans);
  const L = await p.evaluate(() => PSBModel.load(localStorage).project.spans.lengths.map(Number));
  await pub(L.concat([90])); d = await click('dgPull'); assert.match(d.at(-1) || '', /Cannot pull the deck geometry[\s\S]*Span count/); assert.equal(await saved(), null); ok('another span count: refused, nothing stored');
  await pub(L); await p.evaluate(() => PSBHandoffUI && document.querySelectorAll('[data-ho-new]').forEach(s => { s.hidden = !BridgeXfer.isNew(s.dataset.hoNew, 'psbridge'); }));
  assert.equal(await p.evaluate(() => !document.querySelector('[data-ho-new="deckGeometry"]').hidden), true, 'new data shown'); ok('published: "new data" on the row');
  d = await click('dgPull'); assert.match(d.at(-1) || '', /Pull the deck geometry from Bridge Geometry\?[\s\S]*Span 1 length \(ft\)/);
  await p.waitForTimeout(500); const dg = await saved(); assert.ok(dg, 'stored'); assert.equal(dg.spans.length, L.length); assert.equal(dg.source.producer, 'Bridge Geometry'); assert.equal(dg.source.via, 'shared browser storage');
  assert.ok(await p.evaluate(() => !!localStorage.getItem('bridgeSuite.v1.deckGeometry.adopted.psbridge')), 'marker'); assert.match(await p.textContent('#psbHo'), /Last received:\s*pulled from Bridge Geometry/);
  assert.equal(await p.evaluate(() => document.querySelector('[data-ho-new="deckGeometry"]').hidden), true, 'new data gone'); ok(`pulled: deckGeo stored (${dg.spans.length} span, ${dg.spans[0].pts.length} points), marker set, the row names Bridge Geometry`);
  // DKG-L: the 3D view's Export to Revit, placed by it; unticked: flat at the entered elevation
  await p.evaluate(() => document.querySelector('#tabBar [data-otab="3d"]').click()); await p.waitForSelector('#v3d-rvt summary');
  if (!(await p.evaluate(() => document.querySelector('#v3d-rvt').open))) await p.click('#v3d-rvt summary');
  assert.deepEqual(await p.evaluate(() => [document.querySelector('#v3d_rplace').checked, document.querySelector('#v3d_relev').disabled]), [true, true], 'ticked, elevation not used');
  { const fs = await import('fs'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#v3d_rvt')]); const D = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    assert.deepEqual([D.project.frame.x0, D.project.frame.y0], [1000, 5000]); const z = Math.max(...D.components.find(c => c.id === 'DECK').polys[0].v.map(v => v[2]));
    assert.ok(Math.abs(z - (100 + 0.01 * L.reduce((a, b) => a + b, 0))) < 1e-6, `deck top ${z}`); assert.match(await p.textContent('#v3d-rvt-msg'), /placed by Bridge Geometry/);
    await p.click('#v3d_rplace'); await p.waitForFunction(() => !document.querySelector('#v3d_relev').disabled); await p.fill('#v3d_relev', '250');
    const [d2] = await Promise.all([p.waitForEvent('download'), p.click('#v3d_rvt')]); const F = JSON.parse(fs.readFileSync(await d2.path(), 'utf8'));
    assert.equal(F.project.frame, undefined); assert.match(await p.textContent('#v3d-rvt-msg'), /placed flat/);
    await p.click('#v3d_rplace'); }
  ok('3D view, Export to Revit: placed by Bridge Geometry (origin E 1000, N 5000; the deck top at the sent elevation); unticked: flat at 250 ft');
  await p.evaluate(() => document.querySelector('#tabBar [data-otab="rpt"]').click()); await p.waitForSelector('.rp-doc .rp-step', { timeout: 180000 }); await p.waitForTimeout(500);
  const rr = await p.evaluate(() => { const t = [...document.querySelectorAll('.rp-doc td, .rp-doc th')].find(x => x.textContent.trim() === 'Deck geometry'); return t ? t.parentNode.textContent : null; });
  assert.ok(rr && /from Bridge Geometry[\s\S]*used only to place the Revit model/.test(rr), String(rr)); ok('report, Project section: the "Deck geometry" row (source; not used by any result)');
  await p.click('#inTabs [data-itab="proj"]'); await p.waitForSelector('#psbHo [data-ho="dgDrop"]');
  d = await click('dgDrop'); assert.match(d.at(-1) || '', /Stop using the deck geometry/); await p.waitForTimeout(400); assert.equal(await saved(), null); ok('Stop using: deckGeo removed');
  assert.deepEqual(errs, [], 'console errors'); ok('0 console errors');
  console.log(`ok  PS Bridge deck geometry pull: ${n} checks (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
} catch (e) {
  console.log('FAIL', e.message, '\n console errors:', errs.slice(0, 5)); process.exitCode = 1;
} finally { await b.close(); }
