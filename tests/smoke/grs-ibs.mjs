#!/usr/bin/env node
// GRS-IBS Abutment Design (apps/grs-ibs) in headless Chromium, file://, CDN libraries from tests/libs. ~25 s
//   1. opens with no console error; every input and output tab draws; every shown worked value on the input tabs equals its step;
//   2. every link of every output tab lands on a tab, and a step link on its step;
//   3. pull from the girder apps with the real Steel Bridge payloads: nothing changes before Apply, then the inputs, the source line, the
//      .adopted.grsibs record; Undo takes it back; a newer payload shows the notice;
//   4. Abutment 2 different: its inputs start as Abutment 1's, the abutment choice on the calculation tabs, seven sheets;
//   4a. the approach push, the turning of a skewed bridge, the abutment before the beams with a crane: inputs, the load asked for, links;
//   5. autosave, Save as, reload, Export JSON; every key written starts with "grsibs." but the receiver records;
//   6. Drawings: Download DXF gives a valid file; Report: no NaN; 3D view draws; 390 px: no sideways scroll.
//   SHOTS=<dir> node tests/smoke/grs-ibs.mjs
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { loadShared } from '../engine/harness.mjs';

const SHOTS = process.env.SHOTS; let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const St = f => path.join(REPO, 'apps/steel-bridge', f);
const S = loadShared('units.js', 'steps.js', 'vehicles.js', 'moving-load.js', 'lldf.js', 'handoff-store.js', 'handoff-stale.js', 'bearing-loads.js', ...['engine/model.js', 'engine/sections.js', 'engine/owners.js', 'engine/lldf.js', 'engine/loads.js', 'engine/analysis.js', 'engine/framing.js', 'engine/crossframes.js', 'engine/hostale.js', 'ui/handoffs.js'].map(St));
const SP = S.SBDModel.defaultProject(); SP.spans.lengths = [95]; SP.xs.skews = [15, 15]; const stamp = (r, t) => ({ ...JSON.parse(JSON.stringify(r.payload)), producedAt: t });
const BL = stamp(S.SBDHandoffs.blPayload(SP), '2026-12-29T10:00:00Z'), SG = stamp(S.SBDHandoffs.sgPayload(SP), '2026-12-29T10:00:00Z');
const OTHER = { 'psb2.project.current': '{"x":1}', 'bridgeSuite.v1.bearingLoads': JSON.stringify(BL), 'bridgeSuite.v1.superGeometry': JSON.stringify(SG) };
const { b, ctx, p, errs } = await openPage(path.join(REPO, 'apps/grs-ibs/index.html'), { vw: 1500, vh: 950, ls: OTHER });
const shot = f => (SHOTS ? p.screenshot({ path: path.join(SHOTS, `grs-ibs-${f}.png`) }) : null), J = f => p.evaluate(f), inT = id => p.click(`[data-itab="${id}"]`), outT = id => p.click(`[data-otab="${id}"]`);
let reply = []; p.removeAllListeners('dialog'); p.on('dialog', async d => { const r = reply.shift(); await d.accept(typeof r === 'string' ? r : undefined); });
try {
  await p.waitForFunction(() => window.GRSApp && window.GRSApp.res, null, { timeout: 15000 });
  const INS = await J(() => [...document.querySelectorAll('[data-itab]')].map(e => e.dataset.itab)), OUTS = await J(() => [...document.querySelectorAll('[data-otab]')].map(e => e.dataset.otab));
  assert.deepEqual(INS, ['proj', 'bridge', 'loads', 'dia', 'abut', 'soil', 'reinf', 'crit']); assert.deepEqual(OUTS, ['sum', 'loads', 'dia', 'external', 'internal', 'settle', 'stage', 'layout', 'v3d', 'rpt', 'dwg']);
  for (const t of INS) { await inT(t); const s = await p.innerText('#inPanes'); assert.ok(s.length > 60 && !/NaN|undefined|Infinity/.test(s), t); }
  const need = await J(() => { GRSApp.showITab('reinf'); const I = GRSApp.res.ab[0].I; return [document.querySelector('#inPanes').innerText, Math.ceil(I.s8 * 4800 - 1e-6).toLocaleString('en-US')]; }); assert.ok(need[0].includes(need[1]) && +need[1].replace(',', '') > 1000, 'strength needed ' + need[1]);
  ok('input tabs draw, worked values shown');
  let links = 0;
  for (const t of OUTS) { await outT(t); if (t === 'v3d') await p.waitForSelector('#v3Host canvas', { timeout: 15000 }); await p.waitForTimeout(t === 'rpt' ? 300 : 30); const s = await p.innerText('#out'); assert.ok(s.length > 60 && !/NaN|undefined|Infinity|\[object/.test(s), t); await shot(t);
    const bad = await J(() => [...document.querySelectorAll('#out [data-go], #dash [data-go]')].filter(a => a.offsetParent).map(a => a.dataset.go).filter(g => { const [k, id] = g.split('|'); return !document.querySelector(k === 'in' ? `[data-itab="${id}"]` : `[data-otab="${id}"]`); })); assert.deepEqual(bad, [], t); }
  await outT('sum'); const go = await J(() => [...new Set([...document.querySelectorAll('#out [data-go^="out|"], #dash [data-go^="out|"]')].map(a => a.dataset.go))]);
  for (const g of go) { const [, tab, st] = g.split('|'); const r = await J(new Function('return (' + ((g, tab, st) => { const [, t, s, a] = g.split('|'); GRSApp.go(t, a === '' || a == null ? undefined : +a, s); return document.querySelector('[data-otab][aria-selected="true"]').dataset.otab === t && (!s || s === 'layout' || !!document.getElementById('st-' + s)); }).toString() + ')(' + JSON.stringify(g) + ')')); assert.ok(r, g); links++; }
  assert.ok(links > 20); ok(`${links} links from the summary and the check list land on their steps`);

  await inT('proj'); await p.click('[data-ho="pull"]'); await p.waitForSelector('dialog[open]'); const before = await J(() => GRSApp.P.loads.DC); assert.equal(before, 175); await shot('pull');
  const opt = await J(() => [...document.querySelectorAll('#hoGrp option')].map(o => o.textContent)); assert.equal(opt.length, 2); await p.click('dialog[open] button:has-text("Apply")'); await p.waitForTimeout(100);
  const got = await J(() => ({ DC: GRSApp.P.loads.DC, span: GRSApp.P.bridge.span, skew: GRSApp.P.bridge.skew, src: GRSApp.P.loads.src, ad: Object.keys(localStorage).filter(k => /adopted/.test(k)), card: document.getElementById('hoCard').innerText }));
  const DC = Math.max(...BL.lines.map(l => l.girders.reduce((s, g) => s + g.DC1 + g.DC2, 0))); assert.ok(Math.abs(got.DC - DC) < 0.02); assert.equal(got.span, 95); assert.equal(got.skew, 15); assert.ok(got.src.parts.loads && got.src.parts.geom); assert.ok(got.ad.length === 2 && got.ad.every(k => /adopted\.grsibs$/.test(k)), got.ad.join()); assert.match(got.card, /Last received/);
  await outT('sum'); const bigger = await p.innerText('#out'); assert.ok(!/NaN|undefined/.test(bigger)); await shot('pulled'); ok('the pull: reviewed, applied, recorded');
  await p.click('#bUndo'); assert.equal(await J(() => GRSApp.P.loads.DC), 175); await p.click('#bRedo'); assert.equal(await J(() => GRSApp.P.bridge.span), 95); ok('Undo and Redo of the pull');
  await J(new Function(`const v = ${JSON.stringify({ ...BL, producedAt: '2026-12-30T10:00:00Z' })}; v.lines.forEach(l => l.girders.forEach(g => { g.DC1 += 10; })); localStorage.setItem('bridgeSuite.v1.bearingLoads', JSON.stringify(v)); window.dispatchEvent(new StorageEvent('storage', { key: 'bridgeSuite.v1.bearingLoads' }));`)); await p.waitForTimeout(400); assert.match(await p.innerText('#notices'), /has sent new values/); ok('a newer hand-off shows a notice');

  await inT('crit'); await outT('sum'); assert.match(await p.innerText('#out'), /What the bridge crosses/); assert.equal(await p.locator('[data-path="site.vc"]').count(), 0); await p.selectOption('[data-path="site.cross"]', 'rail'); await p.selectOption('[data-path="owner"]', 'ridot'); await p.waitForTimeout(80);
  for (const [k, v] of [['site.vc', '24'], ['site.vcReq', '23'], ['site.hc', '26'], ['site.hcReq', '18'], ['site.shelf', '4'], ['crit.post', '30']]) { const f = p.locator(`[data-path="${k}"]`); await f.fill(v); await f.press('Tab'); }
  assert.deepEqual(await J(() => [GRSApp.P.site.cross, GRSApp.P.site.vc, GRSApp.P.site.hcReq, GRSApp.P.crit.post]), ['rail', 24, 18, 30]); const su = await p.innerText('#out'); assert.ok(!/What the bridge crosses/.test(su) && /Settlement after construction/.test(su) && /Sliding of the bridge on the beds/.test(su), 'summary'); await shot('ridot'); await p.setViewportSize({ width: 1500, height: 1500 }); await shot('crit'); await p.setViewportSize({ width: 1500, height: 950 });
  assert.match(await J(() => SharedReport.text(SharedReport.build(GRSReport.model(GRSApp.res)))), /a railroad[^]*24 ft \/ 23 ft/); 
  await outT('sum'); await p.click('#out [data-size]'); await p.waitForSelector('#szDlg[open]'); const sz = await p.innerText('#szDlg'); assert.match(sz, /Strip footing thickness\s+18 in\s+24 in/); assert.match(sz, /Setback, facing to the strip\s+8 in\s+24 in/); assert.ok(!/NaN|undefined/.test(sz)); await shot('size'); const was = await J(() => JSON.stringify(GRSApp.P));
  await p.click('#szDlg [data-act="cancel"]'); assert.equal(await J(() => JSON.stringify(GRSApp.P)), was); await p.click('#dash [data-size]'); await p.click('#szDlg [data-act="apply"]'); await p.waitForTimeout(80); assert.deepEqual(await J(() => [GRSApp.P.dia.tf, GRSApp.P.abut[0].ab, GRSApp.res.checks.filter(c => c.st === 'fail' && c.ab < 1).map(c => c.id).join()]), [24, 24, 'layout']); assert.equal(await p.inputValue('#inPanes [data-path="dia.tf"]'), '24');
  await p.click('#bUndo'); assert.equal(await J(() => JSON.stringify(GRSApp.P)), was); ok('Find sizes that pass: shown, cancelled, applied, one Undo');
  await J(() => GRSApp.update(P => { P.owner = 'none'; })); ok('the crossing, the railroad clearances and the RIDOT values are asked');
  /* the push of the approach, the skew and the stage before the beams: inputs, the open load, links between the tabs */
  await inT('loads'); assert.equal(await p.locator('[data-path="therm.Kp"]').count(), 0); await p.selectOption('[data-path="therm.kMode"]', 'full'); assert.equal(await p.locator('[data-path="therm.Kp"]').count(), 1); const pu = await J(() => [document.querySelector('[data-out="push"]').textContent, GRSApp.res.push.K]); assert.ok(+pu[0] > 5); assert.equal(pu[1], 6.13); await p.selectOption('[data-path="therm.kMode"]', 'auto');
  await outT('external'); assert.match(await p.innerText('#out'), /Turning of the skewed bridge in plan/i); await p.click('#st-tw\\.E a[data-go]'); assert.equal(await J(() => document.querySelector('[data-otab][aria-selected="true"]').dataset.otab), 'dia'); assert.ok(await J(() => !!document.getElementById('st-tp.E')));
  await outT('stage'); await p.click('#out [data-go="in|crit"]:has-text("Site & limits") >> nth=1'); await p.check('[data-path="stage.crane"]'); assert.match(await p.innerText('#dash'), /Crane outrigger load\s+enter/); assert.match(await p.innerText('#out'), /not entered yet/); await p.fill('[data-path="stage.Pc"]', '80'); await p.press('[data-path="stage.Pc"]', 'Tab'); await p.waitForTimeout(50);
  assert.match(await p.innerText('#dash'), /Crane pad: service pressure\s+0\.80/); assert.ok(!/NaN|undefined|\[\[/.test(await p.innerText('#out'))); assert.ok(await J(() => !!document.getElementById('st-cc.t')));
  if (SHOTS) { await p.setViewportSize({ width: 1500, height: 2600 }); for (const t of ['stage', 'dia', 'external', 'internal', 'sum']) { await outT(t); await J(() => { const o = document.querySelector('#out'); o.scrollTop = 0; }); if (t === 'dia') await J(() => document.getElementById('st-tp.d').scrollIntoView()); if (t === 'internal') await J(() => document.getElementById('st-mp.F').scrollIntoView({ block: 'center' })); if (t === 'external') await J(() => document.getElementById('st-tw.E').scrollIntoView({ block: 'center' })); await p.waitForTimeout(60); await shot('new-' + t); } await inT('loads'); await shot('new-in-loads'); await p.setViewportSize({ width: 1500, height: 950 }); }
  await J(() => GRSApp.update(P => { P.stage.crane = false; P.stage.Pc = null; })); ok('the approach push, the skewed bridge and the crane: inputs, open load, links');

  await inT('abut'); await p.click('#inPanes label:has-text("Abutment 2 the same") , #inPanes input[type=checkbox]'); await p.waitForTimeout(100); assert.equal(await J(() => GRSApp.P.same), false); assert.equal(await J(() => GRSApp.P.abut[1].courses === GRSApp.P.abut[0].courses), true);
  await J(() => GRSApp.update(P => { P.abut[1].courses = 22; })); await outT('external'); await p.click('[data-oab="1"]'); assert.equal(await J(() => document.querySelector('[data-oab="1"]').getAttribute('aria-pressed')), 'true'); await shot('two'); await outT('dwg'); assert.match(await p.innerText('#out'), /7 sheets/i); ok('Abutment 2 different: own inputs, results and sheets');

  const [d1] = await Promise.all([p.waitForEvent('download'), p.click('#dwX')]), dxf = fs.readFileSync(await d1.path(), 'utf8'); assert.match(d1.suggestedFilename(), /\.dxf$/); assert.ok(/AC1009/.test(dxf) && /EOF\s*$/.test(dxf) && dxf.length > 50000); ok('Download DXF');
  await inT('proj'); reply = ['Smoke bridge']; await p.click('button:has-text("Save as")'); await p.waitForTimeout(400); const nm = await J(() => { const i = document.querySelector('dialog[open] input'); return !!i; }); if (nm) { await p.fill('dialog[open] input', 'Smoke bridge'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
  assert.ok(await J(() => (localStorage.getItem('grsibs.projects.v1') || '').includes('Smoke bridge')), 'saved'); await p.reload(); await p.waitForFunction(() => window.GRSApp && window.GRSApp.res); assert.deepEqual(await J(() => [GRSApp.P.bridge.span, GRSApp.P.same, GRSApp.P.abut[1].courses]), [95, false, 22]);
  const [d2] = await Promise.all([p.waitForEvent('download'), (async () => { await inT('proj'); await p.click('button:has-text("Export JSON")'); })()]), js = JSON.parse(fs.readFileSync(await d2.path(), 'utf8')); assert.equal(js.format, 'grs-ibs.project'); assert.equal(js.project.bridge.span, 95);
  const keys = await J(() => Object.keys(localStorage)); assert.deepEqual(keys.filter(k => !/^(grsibs\.|bridgeSuite\.v1\.|psb2\.project\.current$)/.test(k)), []); assert.equal(await J(() => localStorage.getItem('psb2.project.current')), '{"x":1}'); ok('save, reload, export, storage keys');

  await p.setViewportSize({ width: 390, height: 800 }); await outT('sum'); await p.waitForTimeout(150); const w = await J(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(w[0] <= w[1] + 1, 'sideways ' + w); await shot('phone'); ok('390 px');
  assert.deepEqual(errs, []); ok('no console errors'); console.log(`\n${n} passed`);
} catch (e) { console.error('FAIL', e.message, e.stack.split('\n').find(l => /grs-ibs\.mjs/.test(l)), errs); process.exitCode = 1; await shot('fail'); } finally { await b.close(); }
