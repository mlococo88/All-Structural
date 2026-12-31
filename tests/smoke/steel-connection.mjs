#!/usr/bin/env node
// Steel Connection Design (apps/steel-connection) in headless Chromium, file://, CDN libraries from tests/libs. ~20 s
//   1. opens with no console error; every input and output tab draws for all six connection types;
//   2. every link of the Summary, the check list and the calculation tabs lands on a tab, and a step link on its step;
//   3. connections: add, change of type, copy, delete, Undo; a girder support fits the copes; the Column tab only for moment connections;
//   4. loads: paste from a spreadsheet, a bad line changes nothing, the governing row; LRFD / ASD; fractions; a value out of range is refused;
//   5. Find sizes that pass: shown, cancelled, applied, one Undo;
//   6. autosave, Save as, reload, Export JSON; every key written starts with "stconn." but the shared save bar's own;
//   7. Drawings: Download DXF gives a valid file; Report: no NaN, no open reference; 3D view draws; 390 px: no sideways scroll.
//   SHOTS=<dir> node tests/smoke/steel-connection.mjs
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { openPage, REPO } from '../lib.mjs';

const SHOTS = process.env.SHOTS; let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const OTHER = { 'psb2.project.current': '{"x":1}' };
const { b, p, errs } = await openPage(path.join(REPO, 'apps/steel-connection/index.html'), { vw: 1500, vh: 950, ls: OTHER });
const shot = f => (SHOTS ? p.screenshot({ path: path.join(SHOTS, `steel-connection-${f}.png`) }) : null), J = (f, a) => p.evaluate(f, a), inT = id => p.click(`[data-itab="${id}"]`), outT = id => p.click(`[data-otab="${id}"]`), CLEAN = /NaN|undefined|Infinity|\[object|\[\[|§/;
let reply = []; p.removeAllListeners('dialog'); p.on('dialog', async d => { const r = reply.shift(); await d.accept(typeof r === 'string' ? r : undefined); });
const put = async (q, v) => { const f = p.locator(q); await f.fill(v); await f.press('Tab'); await p.waitForTimeout(40); };
try {
  await p.waitForFunction(() => window.SCApp && window.SCApp.res, null, { timeout: 15000 });
  const INS = await J(() => [...document.querySelectorAll('[data-itab]')].map(e => e.dataset.itab)), OUTS = await J(() => [...document.querySelectorAll('[data-otab]')].map(e => e.dataset.otab));
  assert.deepEqual(INS, ['proj', 'cons', 'mem', 'con', 'col', 'lds']); assert.deepEqual(OUTS, ['sum', 'bolts', 'conn', 'beam', 'weld', 'sup', 'layout', 'rpt', 'dwg', 'v3d']);
  await inT('cons'); for (const k of ['da', 'ep', 'dwf', 'bfp', 'eep']) { await p.selectOption('#addK', k); await p.click('[data-add]'); } assert.equal(await J(() => SCApp.P.conns.map(c => c.mark + c.kind).join()), 'C1spl,C2da,C3ep,C4dwf,C5bfp,C6eep'); assert.equal(await J(() => SCApp.res.status), 'pass');
  let links = 0;
  for (let i = 0; i < 6; i++) {
    await outT('sum'); await p.selectOption('#ocSel', String(i)); assert.equal(await J(() => SCApp.ci), i); const mom = i > 2, kind = await J(() => SCApp.con.kind);
    assert.equal(await p.locator('[data-itab="col"]').isVisible(), mom, 'Column tab ' + kind);
    for (const t of INS.filter(x => x !== 'col' || mom)) { await inT(t); const s = await p.innerText('#inPanes'); assert.ok(s.length > 60 && !CLEAN.test(s), kind + ' in ' + t); assert.equal(await p.locator('#inPanes [data-pane]:not([hidden]) select').evaluateAll(L => L.filter(x => x.selectedIndex < 0).length), 0, kind + ' a list with no value on ' + t); await shot(`${kind}-in-${t}`); }
    for (const t of OUTS.filter(x => x !== 'rpt' && x !== 'v3d')) { await outT(t); await p.waitForTimeout(20); const s = await p.innerText('#out'); assert.ok(s.length > 60 && !CLEAN.test(s), `${kind} ${t}: ${(CLEAN.exec(s) || []).input}`.slice(0, 300)); if (i === 0 || t === 'sum' || t === 'conn' || t === 'sup' || t === 'layout') await shot(`${kind}-${t}`); }
    const go = await J(() => { const S = new Set(); SCApp.refresh(); document.querySelectorAll('#out [data-go], #dash [data-go], #inPanes [data-go]').forEach(a => S.add(a.dataset.go)); return [...S]; });
    for (const g of go) { const r = await J(g => { const [k, t, s] = g.split('|'); if (k === 'in') return !!document.querySelector(`[data-itab="${t}"]`); SCApp.go(t, -1, s); return document.querySelector('[data-otab][aria-selected="true"]').dataset.otab === t && (!s || !!document.querySelector(`#out [data-opane="${t}"] [id="st-${s}"].hit`)); }, g); assert.ok(r, kind + ' ' + g); links++; }
  }
  assert.ok(links > 100, String(links)); ok(`six connection types: every tab draws; ${links} links land`);

  await J(() => SCApp.setCon(0)); await inT('mem'); await p.selectOption('[data-path="@sup.type"]', 'gw'); await p.selectOption('[data-path="@sup.shape"]', 'W21X62'); await p.click('[data-cope]'); const cp = await J(() => [SCApp.con.beam.ct, SCApp.con.beam.dct, SCApp.con.bolts.y1, SCApp.d.limits.filter(l => /cope/i.test(l.label) && !l.ok).length]); assert.ok(cp[0] >= 3.5 && cp[1] >= 1 && cp[3] === 0, cp.join()); await shot('girder');
  await p.selectOption('[data-path="@sup.type"]', 'cf'); assert.equal(await J(() => SCApp.con.beam.dct), 0); await inT('cons'); await p.selectOption('[data-kind="0"]', 'da'); assert.deepEqual(await J(() => [SCApp.con.kind, SCApp.con.beam.shape, SCApp.con.loads[0].V, SCApp.con.mark]), ['da', 'W16X50', 49.6, 'C1']); await p.click('#bUndo'); assert.equal(await J(() => SCApp.con.kind), 'spl');
  await p.waitForTimeout(700); await p.selectOption('#ocSel', '1'); await inT('con'); assert.equal(await p.locator('[data-go="out|weld|wo.Rn|"]').count(), 0); await p.selectOption('[data-path="@ang.out"]', 'weld'); await p.click('[data-go="out|weld|wo.Rn|"]');   // the note on the elastic weld strength, and its link
  assert.ok(await p.locator('[id="st-wo.Rn"]').isVisible()); assert.match(await J(() => document.body.innerText), /use the elastic strength, not the instantaneous center strength/); await shot('angle-weld'); await p.click('#bUndo'); assert.equal(await J(() => SCApp.con.ang.out), 'bolt'); await inT('cons'); await p.selectOption('#ocSel', '5');
  await p.click('[data-dup="0"]'); assert.deepEqual(await J(() => [SCApp.P.conns.length, SCApp.con.mark, SCApp.con.kind]), [7, 'C7', 'spl']); await p.waitForTimeout(700); await p.click('[data-del="6"]'); assert.deepEqual(await J(() => [SCApp.P.conns.length, SCApp.ci]), [6, 5]); await p.click('#bUndo'); assert.equal(await J(() => SCApp.P.conns.length), 7); await p.click('[data-del="6"]'); ok('support change, copes, change of type, copy, delete, Undo');

  await J(() => SCApp.setCon(4)); await inT('lds'); await p.click('[data-lpaste]'); await p.fill('#ldTxt', 'Combo\tV\tM\tN\n1.2D+1.6L\t42\t252\t0\n1.2D+W+L\t30\t(180)\t10'); await p.click('[data-lput="set"]'); assert.deepEqual(await J(() => SCApp.con.loads.map(r => [r.name, r.V, r.M, r.N].join())), ['1.2D+1.6L,42,252,0', '1.2D+W+L,30,-180,10']); await outT('sum'); assert.match(await p.innerText('#out'), /Governing load[^]*1\.2D\+1\.6L/i); await shot('loads');
  await p.click('[data-lpaste]'); await p.fill('#ldTxt', 'A\t1\t2\nB\tx\t3'); await p.click('[data-lput="add"]'); assert.match(await p.innerText('#notices'), /Line 2/); assert.equal(await J(() => SCApp.con.loads.length), 2); await p.locator('[data-lpaste]').last().click(); ok('paste from a spreadsheet; a bad line changes nothing');
  await J(() => SCApp.setCon(0)); await inT('con'); await p.click('[data-path="@plate.leh"]'); await p.keyboard.press('Control+A'); await p.keyboard.type('1 3/4'); await p.keyboard.press('Tab'); assert.equal(await J(() => SCApp.con.plate.leh), 1.75); await put('[data-path="@bolts.n"]', '0'); assert.equal(await J(() => SCApp.con.bolts.n), 4); assert.ok(await p.locator('[data-path="@bolts.n"].bad').count()); await put('[data-path="@bolts.n"]', '4');
  await p.waitForTimeout(700); await inT('proj'); await p.selectOption('#prjM', 'ASD'); assert.match(await p.innerText('#hdr'), /ASD/); assert.ok(await J(() => SCApp.d.ratio) > 1); await p.click('#bUndo'); assert.equal(await J(() => SCApp.P.method), 'LRFD'); assert.match(await p.innerText('#hdr'), /LRFD/); ok('fractions, a value out of range, LRFD and ASD');

  await J(() => { SCApp.setCon(0); SCApp.update(P => { P.conns[0].loads[0].V = 60; }); }); await outT('sum'); assert.match(await p.innerText('#out'), /not met/); const was = await J(() => JSON.stringify(SCApp.P)); await p.click('#out [data-size]'); await p.waitForSelector('#szDlg[open]'); const sz = await p.innerText('#szDlg'); assert.match(sz, /→/); assert.ok(!CLEAN.test(sz)); await shot('size');
  await p.waitForTimeout(700); await p.click('#szDlg [data-act="cancel"]'); assert.equal(await J(() => JSON.stringify(SCApp.P)), was); await p.click('#dash [data-size]'); await p.click('#szDlg [data-act="apply"]'); assert.equal(await J(() => SCApp.d.status), 'pass'); await p.click('#bUndo'); assert.equal(await J(() => JSON.stringify(SCApp.P)), was); await p.click('#bRedo'); ok('Find sizes that pass: shown, cancelled, applied, one Undo');

  await outT('rpt'); await p.waitForTimeout(400); const rep = await J(() => { const d = SharedReport.build(SCReport.model(SCApp.res)); return [SharedReport.text(d), d.unresolved.length]; }); assert.ok(rep[0].length > 40000 && !/NaN|undefined|Infinity|§\?/.test(rep[0])); assert.equal(rep[1], 0); await shot('report');
  await outT('v3d'); await p.waitForSelector('#v3Host canvas', { timeout: 15000 }); for (let i = 0; i < 6; i++) { await J(k => SCApp.setCon(k), i); await p.waitForTimeout(150); await shot('3d-' + i); } ok('Report and 3D view');
  await outT('dwg'); const [d1] = await Promise.all([p.waitForEvent('download'), p.click('#dwX')]), dxf = fs.readFileSync(await d1.path(), 'utf8'); assert.match(d1.suggestedFilename(), /\.dxf$/); assert.ok(/AC1009/.test(dxf) && /EOF\s*$/.test(dxf) && dxf.length > 50000); await p.selectOption('#dwS', { index: 1 }); assert.equal(await J(() => SCApp.ci), 1); ok('Download DXF; the sheet opens its connection');

  await inT('proj'); reply = ['Smoke frame']; await p.click('button:has-text("Save as")'); await p.waitForTimeout(400); if (await J(() => !!document.querySelector('dialog[open] input'))) { await p.fill('dialog[open] input', 'Smoke frame'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
  assert.ok(await J(() => (localStorage.getItem('stconn.projects.v1') || '').includes('Smoke frame')), 'saved'); const P0 = await J(() => JSON.stringify(SCApp.P)); await p.reload(); await p.waitForFunction(() => window.SCApp && window.SCApp.res); assert.equal(await J(() => JSON.stringify(SCApp.P)), P0); assert.equal(await J(() => SCApp.ci), 1);
  const [d2] = await Promise.all([p.waitForEvent('download'), (async () => { await inT('proj'); await p.click('button:has-text("Export JSON")'); })()]), js = JSON.parse(fs.readFileSync(await d2.path(), 'utf8')); assert.equal(js.format, 'steel-connection.project'); assert.equal(js.project.conns.length, 6);
  const keys = await J(() => Object.keys(localStorage)); assert.deepEqual(keys.filter(k => !/^(stconn\.|bridgeSuite\.v1\.projectsUI\.steel-connection\.|psb2\.project\.current$)/.test(k)), []); assert.equal(await J(() => localStorage.getItem('psb2.project.current')), '{"x":1}'); ok('save, reload, export, storage keys');

  await p.setViewportSize({ width: 390, height: 800 }); for (const t of ['sum', 'conn', 'dwg']) { await outT(t); await p.waitForTimeout(120); const w = await J(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(w[0] <= w[1] + 1, `sideways ${t} ${w}`); await shot('phone-' + t); } for (const t of ['cons', 'con', 'lds']) { await inT(t); const w = await J(() => [document.documentElement.scrollWidth, innerWidth]); assert.ok(w[0] <= w[1] + 1, `sideways ${t} ${w}`); await shot('phone-in-' + t); } ok('390 px');
  assert.deepEqual(errs, []); ok('no console errors'); console.log(`\n${n} passed`);
} catch (e) { console.error('FAIL', e.message, e.stack.split('\n').find(l => /steel-connection\.mjs/.test(l)), errs); process.exitCode = 1; await shot('fail'); } finally { await b.close(); }
