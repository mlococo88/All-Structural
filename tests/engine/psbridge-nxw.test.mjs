// apps/ps-bridge NXW (2026-12-01, engineer's answer (a)): the input check flags a NEXT straight row with more strands than its two stems
//   hold side by side: n > 2 × (floor((B − 4) / 2) + 1), B the stem's bottom width (the columns PSBStrandGfx.xy draws, 2 in grid, 2 in
//   cover; the rule of engine/autodesign.js stacked(), PSAD-NX). Checked: (1) the limit by hand for each NEXT; (2) the MassDOT standard
//   NEXT F pattern (Part II dwg 9.2.5: 3 a stem at 2.5 in, 5 a stem at 4.5 / 6.5 / 8.5 / 10.5 in) passes on every NEXT F; (3) the message;
//   (4) other shapes unaffected; (5) a valid design's result unchanged (the check only reads inputs).
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import vm from 'node:vm';
import { loadShared, test, ROOT } from './harness.mjs';

const APP = path.join(ROOT, 'apps/ps-bridge');
const page = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
const W = loadShared(...[...page.matchAll(/^\s*'([^']+\.js)',?/gm)].map(m => path.join(APP, m[1])));
const G = vm.runInContext('GIRDERS', W), J = v => JSON.parse(JSON.stringify(v));
const project = (girder, rows) => { const P = W.PSBModel.newProject(); P.base.girder = girder; P.base.rows = rows.map(r => ({ nd: 0, dbnd: 0, ...r }));
  P.base.harp = { n: 0, yEnd: 8, yMid: 4, frac: 0.4 }; P.base.ts = 6; P.xs.bays = [8, 8, 8, 8]; P.spans.lengths = [60]; return P; };
const errs = P => J(W.PSBInputCheck.collect(P).errors).filter(e => /^base\.rows\./.test(e.path));
const NEXTS = Object.keys(G).filter(k => G[k].next);

test('NXW (1)(3): a NEXT row holds 2 × (floor((B − 4)/2) + 1) strands; one more is an input error on n with the reason', () => {
  assert.ok(NEXTS.length >= 8);
  for (const k of NEXTS) {
    const B = +G[k].B, cols = Math.floor((B - 4) / 2) + 1;   // B 13.0–13.75 in: floor(4.5–4.875) + 1 = 5
    assert.equal(cols, 5, k);
    assert.deepEqual(errs(project(k, [{ n: 10, y: 4.5 }])), [], `${k}: 10 fit`);
    const e = errs(project(k, [{ n: 11, y: 4.5 }]));
    assert.equal(e.length, 1, k); assert.equal(e[0].path, 'base.rows.0.n');
    assert.ok(e[0].msg.startsWith(`Straight strand rows, row 1: 11 strands at y = 4.5 in do not fit side by side in the two stems of the ${k}: a stem's bottom (B = ${String(B).replace(/\.?0+$/, '')} in) holds floor((B − 4) / 2) + 1 = 5 strands on the 2 in grid with 2 in cover, so a row holds at most 10 (5 a stem)`), e[0].msg);
  }
});

test('NXW (2): the MassDOT standard NEXT F pattern (Part II dwg 9.2.5) has no input error on any NEXT F', () => {
  // 3 a stem in the bottom row (2.5 in), 5 a stem in the rows above every 2 in; edge distance (B − 8)/2 = 2⅞ / 2¾ / 2⅝ / 2½ in on 24F–36F
  for (const k of NEXTS.filter(k => /F$/.test(k))) {
    const P = project(k, [{ n: 6, y: 2.5 }, { n: 10, y: 4.5 }, { n: 10, y: 6.5 }, { n: 10, y: 8.5 }, { n: 10, y: 10.5 }]);
    assert.deepEqual(errs(P), [], k);
  }
});

test('NXW (4)(5): other shapes are not checked by this rule; a valid NEXT design computes as before', () => {
  assert.ok(!errs(project('PCI BT-72', [{ n: 12, y: 2 }])).some(e => /two stems/.test(e.msg)));
  const P = project('NEXT 36F', [{ n: 10, y: 2.5 }, { n: 10, y: 4.5 }]), inp = W.PSBDesign.inputs(P);
  const R = W.PSBHoldDown.compute(J(inp)); assert.ok(!R.error);
  assert.equal(JSON.stringify(J(W.computeAll(J(inp))).ss.rows), JSON.stringify(J(R.ss.rows)), 'the strand rows the engine uses: n and y as entered');
});
