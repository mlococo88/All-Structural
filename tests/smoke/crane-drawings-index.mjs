#!/usr/bin/env node
// Crane Pick Analyzer (apps/crane-pick): the Drawings tab's sheet index beside the preview (CRDWIDX, 2026-12-13; Steel Bridge DWIDX,
// engineer 2026-12-10). Layout only. The project of tests/smoke/crane-drawings-select.mjs (base map None, the SYNTHETIC fake crane).
//   1. 1440 px: the sheet index left of the preview, tops aligned, 1/3 : 2/3; its list scrolls in about the preview's height with the
//      header row kept in view; the "Entered and worked on" column folded under each title (the column hidden, the links shown); a row
//      click on a scrolled list previews that sheet and keeps the list's scroll; no sideways scroll.
//   2. 390 px: stacked as before (the preview above the index, the column shown, the folded links hidden); no sideways scroll; 0 console errors.
//   node tests/smoke/crane-drawings-index.mjs   (SHOTS=<dir> for screenshots)
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';


const SHOTS = process.env.SHOTS;
const FILE = path.join(REPO, 'apps/crane-pick/index.html');
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, `${m || ''}: ${a} vs ${b} (tol ${tol})`);
const raw = JSON.parse(fs.readFileSync(path.join(REPO, 'tests/smoke/crane-fake-wheeled.json'), 'utf8'));
raw.app_inputs = Object.assign({}, raw.app_inputs, { ph4: { carrierLb: 40000, carrierCg: 0, upperLb: 30000, upperCg: 0, boomLb: 6000, cwRad: 10 } });
const FW = path.join(process.env.TMPDIR || '/tmp', 'crane-fake-wheeled-ph4.json'); fs.writeFileSync(FW, JSON.stringify(raw));
const { b, p, errs } = await openPage(FILE, { vw: 1440, vh: 900, ls: { 'crane.ui': '{"base":"none","itab":"cranes","dwg":{"aerial":false}}' } });
const shot = async nm => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, nm + '.png') }); } };
const rowsOf = sel => p.$$eval(sel + ' tbody tr', r => r.map(x => [...x.querySelectorAll('td')].map(t => t.innerText.trim())));
try {
  await p.waitForSelector('[data-sp=chip]'); await p.waitForTimeout(300);
  await p.setInputFiles('#crFiles', [FW]); await p.waitForFunction(() => /1 crane loaded/.test(document.querySelector('#crStatus').textContent));
  await p.click('[data-ca=add]'); await p.waitForTimeout(200);
  await p.evaluate(() => { const K = CranePickCranes, M = CranePickModel, c = CranePickApp.P.cranes[0], g = K.groups(c.def).find(g => Object.values(g.configs).some(x => x.id === 'or-full-360')).key;
    CranePickApp.update(P => {
      P.title = Object.assign({}, P.title, { name: 'SMOKE LIFT PLAN', number: 'S-7', by: 'ABC', checker: 'DEF' });
      P.setups.push(M.normSetup({ id: 'u0', name: 'Crane A', craneId: c.id, x: 500, y: 2000, heading: 0, group: g, boom: 60, pad: 100, ground: { mat: { type: 'timber', B: 4, L: 4, t: 12, Fb: 1200, Fv: 150, E: 1.2e6 }, qa: 4000 } }));
      [1000, 1100].forEach((x, i) => P.setups.push(M.normSetup({ id: 'u' + (i + 1), name: 'Crane ' + (i + 1), craneId: c.id, x, y: 2000, heading: 0, group: g, boom: 80, pad: 100 })));
      P.picks.push(M.normPick({ id: 'k1', name: 'Pick 1', setupId: 'u0', pick: { x: 500, y: 2030 }, set: { x: 500, y: 2020 }, load: 20000, rigging: 1000, hook: 1000, ded: 0, swing: 'short' }));
      P.tandems.push(M.normTandem({ id: 't1', name: 'Tandem 1', type: 'tandem', slots: ['u1', 'u2'], girder: { L: 60, W: 40000, cg: 28, H: 6 },
        hooks: [{ s: 10, rig: 1000, hook: 1000, rigH: 10, blk: 4 }, { s: 50, rig: 1000, hook: 1000, rigH: 10, blk: 4 }], pick: { x: 1050, y: 1980, h: 90, z: 105 }, set: { x: 1050, y: 2000, h: 90, z: 120 } }));
      P.routes.push(M.normRoute({ id: 'r1', name: 'Route 1', pts: [{ x: 900, y: 1700 }, { x: 1050, y: 1700 }, { x: 1050, y: 1990 }], rad: [null, 80, null], tandemId: 't1',
        veh: { type: 'semi', L1: 20, e: 1, L2: 40, Wtr: 20000, xt: 8, Wtl: 15000, xtl: 25, nS: 1, nD: 2, nR: 3, tS: 2, tD: 4, tR: 4 }, load: { r: 2, h: 6, B: 8 } }));
      P.items.push(M.normItem({ type: 'power', name: 'OH 115 kV', kv: 115, pts: [{ x: 470, y: 2050 }, { x: 560, y: 2045 }] }));
    }, 'setups'); });
  ok('a project: one single pick with ground and a mat, one tandem girder lift, one trucking route, a power line');

  await p.click('#tabBar [data-otab=dwg]'); await p.waitForSelector('#dwgIdx'); await p.waitForTimeout(300);
  const geo = () => p.evaluate(() => { const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; };
    const t = document.querySelector('.dwg-ix .tscroll'), wc = document.querySelector('#dwgIdx td.dwg-wc'), wo = document.querySelector('#dwgIdx .dwg-wo');
    return { ix: r('.dwg-ix'), pv: r('.dwg-pv'), box: r('.dwg-box'), sh: t.scrollHeight, ch: t.clientHeight, wc: getComputedStyle(wc).display, wo: wo ? getComputedStyle(wo).display : null,
      nWo: document.querySelectorAll('#dwgIdx .dwg-wo a').length, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; });
  const a = await geo();
  assert.ok(a.ix.x + a.ix.w <= a.pv.x + 1 && Math.abs(a.ix.y - a.pv.y) < 1, JSON.stringify(a));
  const r = a.ix.w / (a.ix.w + a.pv.w); assert.ok(r > 0.3 && r < 0.36, 'ratio ' + r.toFixed(3));
  assert.ok(a.ch <= a.box.h + 40 + 40, 'the list no taller than about the preview ' + JSON.stringify(a));
  assert.ok(a.wc === 'none' && a.wo === 'block' && a.nWo > 0, 'the worked-on column folded under the titles ' + JSON.stringify(a));
  assert.ok(a.sw <= a.cw, 'no sideways scroll');
  ok(`1440 px: the index (${a.ix.w.toFixed(0)} px) left of the preview (${a.pv.w.toFixed(0)} px), 1/3 : 2/3, list ${a.ch} of ${a.sh} px, worked-on links under the titles (${a.nWo})`);
  if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await p.evaluate(() => document.querySelector('.dwg-wrap').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300); await p.screenshot({ path: path.join(SHOTS, 'crane-index-1440.png') }); }
  if (a.sh > a.ch + 20) {
    await p.evaluate(() => { const t = document.querySelector('.dwg-ix .tscroll'); t.scrollTop = t.scrollHeight; }); const st0 = await p.evaluate(() => document.querySelector('.dwg-ix .tscroll').scrollTop);
    const head = await p.evaluate(() => { const th = document.querySelector('#dwgIdx thead th'), t = document.querySelector('.dwg-ix .tscroll'); return th.getBoundingClientRect().top - t.getBoundingClientRect().top; });
    assert.ok(Math.abs(head) < 2, 'the header row kept in view ' + head);
    const id = await p.evaluate(() => [...document.querySelectorAll('#dwgIdx tr[data-dsheet]')].reverse().find(t => !t.classList.contains('on')).dataset.dsheet);
    await p.click(`#dwgIdx tr[data-dsheet="${id}"] td:nth-child(2)`); await p.waitForTimeout(400);
    const b2 = await p.evaluate(() => ({ on: document.querySelector('#dwgIdx tr.on').dataset.dsheet, st: document.querySelector('.dwg-ix .tscroll').scrollTop }));
    assert.ok(b2.on === id && Math.abs(b2.st - st0) <= 1, JSON.stringify({ b2, st0, id }));
    ok(`1440 px: a row click on the scrolled list previews "${id}" and keeps the list at ${b2.st} px; the header row stays in view`);
  } else ok(`1440 px: the list fits (${a.sh} px), nothing to scroll`);
  await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(400);
  const c = await geo();
  assert.ok(c.pv.y + c.pv.h <= c.ix.y + 1, 'stacked: preview above the index ' + JSON.stringify(c));
  assert.ok(c.wc !== 'none' && c.wo === 'none', 'stacked: the column shown, the folded links hidden ' + JSON.stringify(c));
  assert.ok(c.sw - c.cw <= 1, '390 px: no page-wide scroll');
  if (SHOTS) { await p.evaluate(() => document.querySelector('.dwg-ix').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300); await p.screenshot({ path: path.join(SHOTS, 'crane-index-390.png') }); }
  assert.deepEqual(errs, []);
  ok('390 px: stacked as before (preview, then the index with its column); no sideways scroll; 0 console errors');
  console.log(`\nall passed (${n})`);
} catch (e) { console.error(e); console.error('console errors:', errs); process.exitCode = 1; } finally { await b.close(); }
