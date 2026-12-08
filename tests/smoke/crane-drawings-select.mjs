#!/usr/bin/env node
// Crane Pick Analyzer (apps/crane-pick): the drawing upgrades of 2026-12-08 (overnight run; display / export only). Headless Chromium,
// file://, base map None, the SYNTHETIC fake crane and the project of tests/smoke/crane-drawings.mjs (pick, tandem, route, power line).
//   1. the project;
//   2. LDRA: every dimension with filled arrowheads (DIMSTYLE SDA<k>), the plan clearance dimensions, the rigging load arrows and the
//      crane / vehicle figure dimensions with opaque SOLID arrowheads; the paper-D title block unchanged (2.6 in);
//   3. SBTB: paper B, the title block 1.3 in tall (cells over a 0.45 in footer strip), its texts inside it, clear of each other and of its
//      lines; every drawing that fits is inside the 7.75 in area;
//   4. SBSEL: the sheet index's tick boxes, All / None, the range box ("15, 6, 4-5, x, 40" on paper B), the selection kept across a paper change and a
//      redraw, Print selected (pages = ticked sheets), Download DXF of selected (valid; only those sheets' entities; file name); nothing
//      stored; 390 px; 0 console errors.
//   node tests/smoke/crane-drawings-select.mjs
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
const { b, p, errs } = await openPage(FILE, { vw: 1280, vh: 900, ls: { 'crane.ui': '{"base":"none","itab":"cranes","dwg":{"aerial":false}}' } });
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

  await p.click('#tabBar [data-otab=dwg]'); await p.waitForSelector('#dwgIdx'); await p.waitForTimeout(200);

  // 2. LDRA: every dimension with filled arrowheads (style SDA<k>), the clearance dimensions, the load arrows and the crane / vehicle figure
  //    dimensions as opaque SOLIDs; the D title block as before (2.6 in)
  const la = await p.evaluate(() => { const B = CranePickDrawingsUI.last, E = B.D.E, sh = id => B.sheets.find(s => s.id === id), inS = (s, f) => E.slice(s.i0, s.i1).filter(f);
    const dims = E.filter(e => e.t === 'DIM'), op = s => inS(s, e => e.t === 'SOLID' && e.op).length;
    const tb = s => inS(s, e => e.l === 'C-TBLK' && e.t === 'LINE' && Math.abs(e.pts[0][1] - e.pts[1][1]) < 1e-9).map(e => +(e.pts[0][1] / s.k).toFixed(3));
    return { nDim: dims.length, ar: dims.every(e => e.ar === 1 && /^SDA/.test(e.ds)), rig: op(sh('rig-t1')), lift: op(sh('lift-k1')), crane: op(sh('crane-u0')), veh: op(sh('routeveh-0')), tbD: [...new Set(tb(sh('lift-k1')))],
      dimTicks: ['crane-u0', 'routeveh-0'].reduce((a, id) => { const s = sh(id); return a + inS(s, e => e.t === 'LINE' && /^C-(CRANE|TRUCK)-DIM$/.test(e.l) && Math.abs(Math.hypot(e.pts[1][0] - e.pts[0][0], e.pts[1][1] - e.pts[0][1]) - 0.07 * s.k) < 1e-6).length; }, 0), clr: inS(sh('lift-k1'), e => e.t === 'LINE' && e.l === 'C-CLR-DIM').length }; });
  assert.ok(la.nDim >= 4 && la.ar, JSON.stringify(la));
  assert.ok(la.rig >= 3, 'rigging: the W_G arrow and the two lifting-point arrows filled ' + la.rig);
  assert.ok(la.lift >= 2 * la.clr, `lift plan: two arrowheads per clearance dimension (${la.clr} lines, ${la.lift} SOLIDs)`);
  assert.ok(la.crane >= 2 && la.veh >= 2, 'crane / vehicle figure dimensions with arrowheads ' + JSON.stringify(la));
  assert.equal(la.dimTicks, 0, 'crane / vehicle figures: no 45-degree tick (0.7 h) left on the dimension layers ' + JSON.stringify(la));
  assert.deepEqual(la.tbD, [3.1], 'paper D: the title block line 2.6 in above its bottom (0.5 + 2.6)');
  ok(`LDRA: ${la.nDim} dimensions with filled arrowheads (SDA style); rigging ${la.rig}, lift plan ${la.lift} (clearance dims), crane ${la.crane}, vehicle ${la.veh} opaque arrowheads; paper D title block unchanged`);

  // 3. SBTB: paper B, the title block 1.3 in tall, its texts inside it and clear of each other and of its lines; every drawing that fits is
  //    inside the 7.75 in area (above 0.5 + 1.3 + 0.45 = 2.25 in); CPB (2026-12-08): every sheet fits (the others split over numbered sheets)
  await p.selectOption('#dwg_paper', 'B'); await p.waitForTimeout(400);
  const tbB = await p.evaluate(() => { const B = CranePickDrawingsUI.last, E = B.D.E, bad = [], low = [];
    B.sheets.forEach(s => { const k = s.k, x0 = s.ox + 0.75 * k, x1 = s.ox + s.W - 0.5 * k, all = E.slice(s.i0, s.i1), ts = all.filter(e => e.l === 'C-TBLK' && e.t === 'TEXT'), ls = all.filter(e => e.l === 'C-TBLK' && e.t === 'LINE');
      const hz = ls.filter(e => Math.abs(e.pts[0][1] - e.pts[1][1]) < 1e-9).map(e => +(e.pts[0][1] / k).toFixed(3)).sort();
      if (JSON.stringify([...new Set(hz)]) !== '[0.95,1.8]') bad.push(`${s.id} lines ${hz}`);
      const box = e => { const w = SharedDxf.str(e.s).length * 0.9 * e.hh, a = e.j === 1 ? e.pts[0][0] - w / 2 : e.j === 2 ? e.pts[0][0] - w : e.pts[0][0]; return [a, e.pts[0][1], a + w, e.pts[0][1] + e.hh]; };
      const bs = ts.map(box);
      bs.forEach((b, i) => { if (b[0] < x0 - 1e-6 || b[2] > x1 + 1e-6 || b[1] < 0.5 * k - 1e-6 || b[3] > 1.8 * k + 1e-6) bad.push(`${s.id} outside: ${ts[i].s}`);
        bs.forEach((c, j) => { if (j > i && b[0] < c[2] && c[0] < b[2] && b[1] < c[3] && c[1] < b[3]) bad.push(`${s.id} overlap: ${ts[i].s} / ${ts[j].s}`); });
        ls.forEach(l => { const [[ax, ay], [bx, by]] = l.pts; if (Math.abs(ax - bx) < 1e-9 && ax > b[0] && ax < b[2] && Math.min(ay, by) < b[3] && Math.max(ay, by) > b[1]) bad.push(`${s.id} line through ${ts[i].s}`);
          if (Math.abs(ay - by) < 1e-9 && ay > b[1] && ay < b[3] && Math.min(ax, bx) < b[2] && Math.max(ax, bx) > b[0]) bad.push(`${s.id} line through ${ts[i].s}`); }); });
      const bb = SharedDxf.bbox(E, s.i0, s.iC); if (s.over || bb[1] < 2.25 * k - 1e-6) low.push(`${s.id} ${(bb[1] / k).toFixed(2)}${s.over ? ' over' : ''}`); });   // CPB (2026-12-08): every B sheet fits (was: every sheet that fits)
    return { n: B.sheets.length, bad, low, title: E.slice(B.sheets[2].i0, B.sheets[2].i1).filter(e => e.l === 'C-TBLK' && e.t === 'TEXT').map(e => e.s) }; });
  assert.deepEqual(tbB.bad, []); assert.deepEqual(tbB.low, []);
  assert.ok(tbB.title.some(t => /LIFT-PLANNING AID/.test(t)) && tbB.title.some(t => /PLOT THIS SHEET AT/.test(t)), 'the aid line and the plot note on paper B');
  ok(`SBTB: paper B, ${tbB.n} sheets: title block 1.3 in (lines at 0.95 / 1.8 in), every text inside it, clear of the others and of its lines; every drawing fits, above 2.25 in`);

  // 4. SBSEL: tick by range, All / None, the selection kept across a paper change; Print selected = the ticked sheets in order;
  //    Download DXF of selected = those sheets' entities only, valid
  const cnt = () => p.$eval('.dwg-nsel', x => +x.textContent);
  assert.equal(await cnt(), 0); assert.ok(await p.$eval('#dwg_printSel', b => b.disabled));
  // CPB (2026-12-08): paper B has 23 sheets (the sheets that did not fit split): 4-5 = the lift plan (1 OF 2) and (2 OF 2), 6 the tandem plan
  // (1 OF 3), 15 crane A (1 OF 3); before CPB "9, 3-4" (11 B sheets). lift-k1p2 is not on paper D: not counted there.
  await p.fill('#dwg_rng', '15, 6, 4-5, x, 40'); await p.click('#dwg_rngGo'); await p.waitForTimeout(100);
  assert.equal(await cnt(), 4); assert.match(await p.textContent('#dwg_rngMsg'), /not read: x; no sheet 40 \(sheets 1 to 23\)/);
  assert.ok(await p.$eval('#dwg_selAll', c => c.indeterminate));
  await p.selectOption('#dwg_paper', 'D'); await p.waitForTimeout(400);
  assert.equal(await cnt(), 3, 'kept across a paper change'); assert.deepEqual(await p.$$eval('[data-dsel]:checked', c => c.map(x => x.dataset.dsel)), ['lift-k1', 'tlift-t1', 'crane-u0']);
  await p.click('[data-dsel="tlift-t1"]'); await p.waitForTimeout(50); assert.equal(await cnt(), 2);
  await p.click('[data-dsel="rig-t1"]'); await p.waitForTimeout(50); assert.equal(await cnt(), 3);
  assert.equal(await p.$eval('#dwg_sheet', s => s.value), 'cover', 'ticking does not change the sheet shown');
  const pr = await p.evaluate(() => { const pages = []; window.print = () => { pages.push([...document.querySelectorAll('#sdx-print .sdx-sheet')].length); }; document.getElementById('dwg_printSel').click(); window.dispatchEvent(new Event('afterprint'));
    return { pages, titles: CranePickDrawingsUI.lastPrint && CranePickDrawingsUI.lastPrint.pages }; });
  assert.deepEqual(pr.pages, [3]);
  const dx = await p.evaluate(() => { let got = null; const d0 = SharedDxf.download; SharedDxf.download = (t, f) => { got = { f, n: (t.match(/\n  0\nTEXT\n/g) || []).length }; }; document.getElementById('dwg_dxfSel').click(); SharedDxf.download = d0;
    const B = CranePickDrawingsUI.last, c = CranePickDrawingsUI.lastDxf, want = B.sheets.filter(s => ['lift-k1', 'rig-t1', 'crane-u0'].includes(s.id)).reduce((a, s) => a + B.D.E.slice(s.i0, s.i1).filter(e => e.t === 'TEXT').length, 0);
    return { got, ok: c.check.ok, errs: c.check.errors, sheets: c.sheets, text: c.check.counts.TEXT, want, full: B.D.E.filter(e => e.t === 'TEXT').length }; });
  assert.ok(dx.ok, dx.errs.join('; ')); assert.deepEqual(dx.sheets, ['lift-k1', 'rig-t1', 'crane-u0']);
  assert.equal(dx.text, dx.want); assert.ok(dx.text < dx.full); assert.equal(dx.got.f, 'SMOKE_LIFT_PLAN_lift_plan_sheets_3_5_9.dxf');
  await p.click('#dwg_selAllL'); await p.waitForTimeout(50); assert.equal(await cnt(), 11); assert.ok(await p.$eval('#dwg_selAll', c => c.checked && !c.indeterminate));
  await p.click('#dwg_selNone'); await p.waitForTimeout(50); assert.equal(await cnt(), 0); assert.ok(await p.$eval('.dwg-xsel', b => b.disabled));
  await p.click('#dwg_selAll'); await p.waitForTimeout(50); assert.equal(await cnt(), 11);
  await p.click('#dwgIdx tbody tr:nth-child(2) td:nth-child(3)'); await p.waitForTimeout(200); assert.equal(await p.$eval('#dwg_sheet', s => s.value), 'notes', 'a row click elsewhere previews the sheet');
  assert.equal(await cnt(), 11, 'the selection kept across the redraw');
  const ls = await p.evaluate(() => Object.keys(localStorage).filter(k => /sel/i.test(k)));
  assert.deepEqual(ls, [], 'nothing stored');
  await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(300);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 1, '390 px: no page-wide scroll');
  assert.deepEqual(errs, []);
  ok(`SBSEL: range "15, 6, 4-5, x, 40" on paper B ticks 4 sheets (3 on paper D) (x and 40 reported); kept across paper D/B and a redraw; Print selected = 3 pages; DXF of selected valid, ${dx.text} of ${dx.full} TEXT (the ticked sheets only), ${dx.got.f}; All / None / header box; 390 px; 0 console errors`);
  console.log(`crane-drawings-select: ${n} checks passed`);
} catch (e) { console.error(e); console.error('console errors:', errs); process.exitCode = 1; } finally { await b.close(); }
