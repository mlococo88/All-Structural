#!/usr/bin/env node
// Base Plate & Anchor Designer: the default project can be built, and an anchor under the column is warned about (BPDEF, 2026-12-22).
//   node tests/smoke/bpad-default.mjs
// 1. a new project: W10X33 on the 18 x 18 plate with anchors at +-6 in: no overlap; the only result that differs from the old default (W12X65) is
//    the plate bending; 2. saved projects keep their column, also a save without a column field; 3. bpColClash() against hand cases.
import path from 'path';
import { openPage, REPO } from '../lib.mjs';

let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const { b, p, errs } = await openPage(path.join(REPO, 'BasePlateAnchorDesigner.html'));
await p.waitForFunction(() => typeof S !== 'undefined' && document.getElementById('tabBar').children.length > 0);
const r = await p.evaluate(() => {
  const out = {}, run = st => { S = mergeState(st); validateInputs(); CC = computeAll(); return { col: colDims().label, clash: bpColClash(), warn: VALIDATION.warns.filter(t => / the column .* in plan/.test(t)), ch: allChecks().map(c => [c.label, c.dcr, c.combo]) }; };
  out.neu = run({}); const old = JSON.parse(JSON.stringify(S)); old.col = { shapeType: 'W', shape: 'W12X65', custom: false, d: 12.1, b: 12.0 }; out.old = run(old); out.oldCol = JSON.stringify(S.col);
  const nocol = JSON.parse(JSON.stringify(old)); delete nocol.col; out.nocol = (run(nocol), JSON.stringify(S.col)); const part = JSON.parse(JSON.stringify(old)); part.col = { shapeType: 'W', shape: 'W14X90' }; out.part = (run(part), JSON.stringify(S.col));
  const c = f => { S = mergeState({}); f(); return bpColClash(); };
  out.c = {
    tipsPlate: c(() => { S.col.shape = 'W12X65'; }),                                                      // +-6, 3 in square washer: covers 4.5..7.5 in x and y; flange y 5.445..6.05, x to 6.0
    clear: c(() => { S.col.shape = 'W12X65'; S.plate.N = 22; S.anchor.edy = 2.5; }),                       // y = +-8.5: washer from 7.0, flange to 6.05
    just: c(() => { S.col.shape = 'W12X65'; S.plate.N = 20.2; S.anchor.edy = 2.5; }), touch: c(() => { S.col.shape = 'W12X65'; S.plate.N = 20.2; S.anchor.edy = 2.6; }),   // y = 10.1 - 2.5 = 7.6: washer from 6.1 > 6.05: clear; y = 7.5: from 6.0: overlap
    inside: c(() => { S.col.shape = 'W14X90'; S.anchor.edx = 9 - 3.5; S.anchor.edy = 9 - 3.5; }),           // between the flanges: washer x 2..5, y 2..5; web to 0.22, flange from 6.29
    web: c(() => { S.col.shape = 'W14X90'; S.anchor.nx = 3; S.anchor.edy = 5.5; }),                         // the middle column of anchors at x = 0 sits on the web: anchors 2 and 5
    tube: c(() => { S.col.shapeType = 'HSS'; S.col.shape = 'HSS14X14'; S.anchor.edx = 6; S.anchor.edy = 6; }),   // inside the tube
    round: c(() => { S.col.shapeType = 'HSS'; S.col.shape = 'HSS14.000 (round)'; }), roundOut: c(() => { S.col.shapeType = 'HSS'; S.col.shape = 'HSS8.625 (round)'; }),   // corner of the washer at (4.5, 4.5): 6.36 in from the centre, against R = 7.0 and 4.31
    ecc: c(() => { S.plate.exc_x = 1; }), std: c(() => { S.plate.holeType = 'std'; S.col.shape = 'W12X40'; }) };   // W10X33 moved 1 in: flange tip at 4.98 > 4.5 on the +x side; a standard hole has a 2 in round washer
  S = mergeState({}); refreshAll(); buildTabs(); return out;
});
ok(r.neu.col === 'W10X33' && !r.neu.clash.length && !r.neu.warn.length, 'new project: W10X33, no anchor under the column (3 in plate washers from 4.5 in, flange tips at 3.98 in: 0.52 in clear)');
ok(r.old.clash.join() === '1,2,3,4' && r.old.warn.length === 1 && /W12X65/.test(r.old.warn[0]), 'the old default: all four anchors on the W12X65 flange tips, warned');
const d = r.neu.ch.filter(([l, v], i) => Math.abs(v - r.old.ch[i][1]) > 1e-12 || l !== r.old.ch[i][0]).map(c => c[0]); ok(r.neu.ch.length === r.old.ch.length && d.join() === 'Base Plate Bending', 'against the old default only the plate bending changes: ' + r.old.ch[0][1].toFixed(3) + ' -> ' + r.neu.ch[0][1].toFixed(3) + (d.length === 1 ? '' : ' (' + d + ')'));
// by hand (0.9D+1.0W governs): n = (18 - 0.8 x 7.96)/2 = 5.816 in, m = (18 - 0.95 x 9.73)/2 = 4.378 in
ok(r.oldCol === r.nocol && r.nocol.includes('W12X65') && JSON.parse(r.part).shape === 'W14X90' && JSON.parse(r.part).d === 12.1, 'saved projects keep their column; a save without a column (or without some of its fields) keeps the old default');
const want = { tipsPlate: '1,2,3,4', clear: '', just: '', touch: '1,2,3,4', inside: '', web: '2,5', tube: '1,2,3,4', round: '1,2,3,4', roundOut: '', ecc: '2,4', std: '' };
for (const [k, v] of Object.entries(want)) ok(r.c[k].join() === v, `overlap, ${k}: anchors ${r.c[k].join() || 'none'} (hand: ${v || 'none'})`);
ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
await b.close(); console.log(fails ? `\n${fails} FAILED` : '\nPASS'); process.exit(fails ? 1 : 0);
